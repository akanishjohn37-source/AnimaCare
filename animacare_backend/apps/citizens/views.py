from rest_framework import viewsets, status, filters
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser
from PIL import Image
import os
import json
from django.conf import settings
from .models import (
    SOSAlert, Pet, Livestock, RescueUpdate,
    PetInsurance, PetGallery, MedicationSchedule, EmergencyContact
)
from .serializers import (
    SOSAlertSerializer, PetSerializer, LivestockSerializer, RescueUpdateSerializer,
    PetInsuranceSerializer, PetGallerySerializer, MedicationScheduleSerializer, EmergencyContactSerializer
)
from apps.shelter.models import Shelter

def get_municipality_from_coords(lat, lng):
    try:
        lat = float(lat)
        lng = float(lng)
    except (ValueError, TypeError):
        return None
    
    # Division based on latitude thresholds:
    if 8.15 <= lat < 8.71:
        return 'Thiruvananthapuram Corporation'
    elif 8.71 <= lat < 9.41:
        return 'Kollam Corporation'
    elif 9.41 <= lat < 10.23:
        return 'Kochi Municipal Corporation'
    elif 10.23 <= lat < 10.90:
        return 'Thrissur Corporation'
    elif 10.90 <= lat < 11.57:
        return 'Kozhikode Corporation'
    elif 11.57 <= lat <= 12.85:
        return 'Kannur Corporation'
    return None

class SOSAlertViewSet(viewsets.ModelViewSet):
    queryset = SOSAlert.objects.all()
    serializer_class = SOSAlertSerializer
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['status', 'is_resolved']
    ordering_fields = ['timestamp']

    def get_queryset(self):
        user = self.request.user
        queryset = SOSAlert.objects.all()
        if user.is_authenticated:
            if user.role == 'civic_authority':
                return queryset.filter(municipality=user.zone)
            elif user.role == 'shelter_admin':
                import apps.shelter.models as shelter_models
                try:
                    shelter = shelter_models.Shelter.objects.get(admin=user)
                    from django.db.models import Q
                    return queryset.filter(Q(municipality=user.zone) | Q(assigned_shelter=shelter)).distinct()
                except shelter_models.Shelter.DoesNotExist:
                    return queryset.filter(municipality=user.zone)
        return queryset

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def nearby(self, request):
        # Return all unresolved alerts OR alerts accepted by this specific shelter
        user = request.user
        if user.role == 'shelter_admin':
            import apps.shelter.models as shelter_models
            try:
                shelter = shelter_models.Shelter.objects.get(admin=user)
                from django.db.models import Q
                alerts = SOSAlert.objects.filter(
                    Q(is_resolved=False, alert_type='rescue', municipality=user.zone) |
                    Q(assigned_shelter=shelter)
                ).distinct().order_by('-timestamp')
            except shelter_models.Shelter.DoesNotExist:
                alerts = SOSAlert.objects.filter(is_resolved=False, alert_type='rescue', municipality=user.zone).order_by('-timestamp')
        else:
            alerts = SOSAlert.objects.filter(is_resolved=False, alert_type='rescue').order_by('-timestamp')
        serializer = self.get_serializer(alerts, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def accept_mission(self, request, pk=None):
        sos = self.get_object()
        if sos.status != 'Pending':
            return Response({'error': 'Mission already accepted by another unit.'}, status=400)
        
        # Link to the admin's shelter
        try:
            shelter = Shelter.objects.get(admin=request.user)
            sos.status = 'Accepted'
            sos.assigned_shelter = shelter
            sos.save()
            return Response({'message': 'Mission Accepted. GPS Lock engaged.'})
        except Shelter.DoesNotExist:
            return Response({'error': 'Unauthorized: No shelter linked to this admin.'}, status=403)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def complete_mission(self, request, pk=None):
        sos = self.get_object()
        shelter = Shelter.objects.get(admin=request.user)
        
        if sos.assigned_shelter != shelter:
            return Response({'error': 'Only the assigned shelter can complete this mission.'}, status=403)
            
        sos.status = 'Resolved'
        sos.is_resolved = True
        sos.save()
        return Response({'message': 'Rescue Mission Complete. Record Archived.'})

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def add_update(self, request, pk=None):
        sos = self.get_object()
        user = request.user
        
        is_authorized = False
        if user.role == 'admin':
            is_authorized = True
        elif user.role == 'civic_authority' and sos.municipality == user.zone:
            is_authorized = True
        elif user.role == 'shelter_admin':
            try:
                shelter = Shelter.objects.get(admin=user)
                if sos.assigned_shelter == shelter:
                    is_authorized = True
            except Shelter.DoesNotExist:
                pass
                
        if not is_authorized:
            return Response({'error': 'Unauthorized: Only the assigned shelter or authorities can update this mission.'}, status=403)
            
        data = request.data
        status_val = data.get('status')
        details = data.get('details', '')
        
        valid_statuses = [choice[0] for choice in RescueUpdate.STATUS_CHOICES]
        if status_val not in valid_statuses:
            return Response({'error': f'Invalid status. Must be one of {valid_statuses}'}, status=400)
            
        update_obj = RescueUpdate.objects.create(
            sos_alert=sos,
            status=status_val,
            details=details,
            author=user
        )
        
        if status_val == 'Resolved':
            sos.status = 'Resolved'
            sos.is_resolved = True
            sos.save()
        else:
            if status_val in ['Accepted', 'En Route', 'Arrived', 'Securing', 'First Aid', 'Transporting', 'Arrived at Shelter']:
                if sos.status != 'Accepted':
                    sos.status = 'Accepted'
                    sos.save()
                    
        # Send websocket or live signal if channels is configured
        from asgiref.sync import async_to_sync
        from channels.layers import get_channel_layer
        import re
        try:
            channel_layer = get_channel_layer()
            if channel_layer:
                cleaned_mun = re.sub(r'[^a-zA-Z0-9_\-\.]', '_', sos.municipality) if sos.municipality else 'all'
                group_name = f"shelters_{cleaned_mun}"
                async_to_sync(channel_layer.group_send)(
                    group_name,
                    {
                        'type': 'sos_update',
                        'sos_id': sos.id,
                        'update': RescueUpdateSerializer(update_obj).data
                    }
                )
        except Exception as e:
            print("Websocket notification failed:", e)
            
        return Response(RescueUpdateSerializer(update_obj).data, status=status.HTTP_201_CREATED)

    def destroy(self, request, *args, **kwargs):
        sos = self.get_object()
        
        # In DRF, request.data inside DELETE might not be populated in some versions if it's sent as body,
        # but let's try to grab it from request.data or request.GET.
        reason = request.data.get('reason', '') or request.GET.get('reason', '')
        details = request.data.get('details', '') or request.GET.get('details', '')
        
        from apps.users.models import Notification
        
        if sos.reporter:
            title = "Alert Removed"
            msg = "Your SOS alert was removed by the Civic Authority."
            
            if reason == 'false_news':
                title = "Alert Removed: False News"
                msg = "Your SOS alert was classified as a hoax or false news and removed."
            elif reason == 'inappropriate':
                title = "Alert Removed: Inappropriate"
                msg = "Your SOS alert was removed for containing inappropriate content."
            elif reason == 'wrong_location':
                title = "Alert Removed: Location Error"
                msg = "Your alert was removed due to an invalid or unverifiable location."
            elif reason == 'no_evidence':
                title = "Alert Removed: No Evidence"
                msg = "Authorities found no evidence at the location. The alert was removed."
            elif reason == 'resolved':
                title = "Alert Handled & Resolved"
                msg = "Your alert has been successfully handled and resolved by the Civic Authority."
            
            if details:
                msg += f" Additional details: {details}"
                
            Notification.objects.create(
                recipient=sos.reporter,
                title=title,
                message=msg
            )
            
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def cancel_mission(self, request, pk=None):
        sos = self.get_object()
        try:
            shelter = Shelter.objects.get(admin=request.user)
            if sos.assigned_shelter != shelter:
                return Response({'error': 'You can only cancel missions assigned to your shelter.'}, status=403)
            
            sos.status = 'Pending'
            sos.assigned_shelter = None
            sos.save()
            return Response({'message': 'Mission Canceled. Alert is now available to other responders.'})
        except Shelter.DoesNotExist:
            return Response({'error': 'Unauthorized: No shelter linked to this admin.'}, status=403)

    def create(self, request, *args, **kwargs):
        # Expecting lat, lng, animal_description, reporter
        data = request.data
        lat = data.get('lat')
        lng = data.get('lng')
        
        alert_type = data.get('alert_type', 'rescue')
        if lat and lng:
            location = f"{lat},{lng}"
            municipality = get_municipality_from_coords(lat, lng) or ""
            sos = SOSAlert.objects.create(
                reporter_id=data.get('reporter'),
                animal_description=data.get('animal_description'),
                location=location,
                alert_type=alert_type,
                municipality=municipality
            )
            # Find shelters nearby (dummy mock for non-GIS local dev)
            nearby_shelters = Shelter.objects.filter(is_verified=True)[:5]
            
            shelters_contacted = [s.id for s in nearby_shelters]
            
            # Send websocket signal to the shelters group
            from asgiref.sync import async_to_sync
            from channels.layers import get_channel_layer
            import re
            cleaned_mun = re.sub(r'[^a-zA-Z0-9_\-\.]', '_', municipality) if municipality else 'all'
            group_name = f"shelters_{cleaned_mun}"
            
            channel_layer = get_channel_layer()
            async_to_sync(channel_layer.group_send)(
                group_name,
                {
                    'type': 'sos_alert',
                    'alert_data': {
                        'id': sos.id,
                        'animal_description': sos.animal_description,
                        'location': sos.location,
                        'timestamp': str(sos.timestamp),
                        'status': sos.status,
                        'alert_type': sos.alert_type,
                        'municipality': sos.municipality
                    }
                }
            )
            
            return Response({'message': 'SOS routed successfully.', 'contacted_shelters': shelters_contacted}, status=status.HTTP_201_CREATED)
        else:
            return Response({'error': 'Missing coordinates.'}, status=status.HTTP_400_BAD_REQUEST)

class PetViewSet(viewsets.ModelViewSet):
    queryset = Pet.objects.all()
    serializer_class = PetSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['species']
    search_fields = ['name', 'breed', 'species']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset.none()
        # Vets can see all pets; citizens only see their own
        if self.request.user.role == 'veterinarian':
            return self.queryset.all()
        return self.queryset.filter(owner=self.request.user)

    def perform_create(self, serializer):
        # Automatically assign the logged-in user as the owner
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=['get'])
    def medical_report(self, request, pk=None):
        from django.shortcuts import get_object_or_404
        pet = get_object_or_404(Pet, pk=pk)
        user = request.user
        
        # Owners can always see their pets
        is_owner = pet.owner == user
        # Veterinarians can see if they have an appointment
        from apps.clinical.models import Appointment
        has_appointment = Appointment.objects.filter(
            pet=pet, 
            vet=user, 
            status__in=['Scheduled', 'Completed']
        ).exists()
        
        if not is_owner and not has_appointment and user.role != 'admin':
            return Response({"error": "Unauthorized access to medical records."}, status=403)
        
        # Fetch detailed history
        from apps.clinical.serializers import ConsultationLogSerializer, SelfReportedRecordSerializer, VaccinationScheduleSerializer
        from apps.clinical.models import VaccinationSchedule, VaccinationScheduleItem
        from datetime import date
        
        consultations = pet.consultations.all().order_by('-date')
        self_reports = pet.self_reports.all().order_by('-date')
        
        # Vaccination schedules for this pet
        vacc_schedules = VaccinationSchedule.objects.filter(pet=pet).order_by('-created_at')
        
        # Upcoming vaccine alerts (next 90 days, not completed)
        today = date.today()
        from datetime import timedelta
        upcoming_items = VaccinationScheduleItem.objects.filter(
            schedule__pet=pet,
            is_completed=False,
            scheduled_date__gte=today,
            scheduled_date__lte=today + timedelta(days=90)
        ).order_by('scheduled_date')[:10]
        
        upcoming_alerts = []
        for item in upcoming_items:
            days_until = (item.scheduled_date - today).days
            upcoming_alerts.append({
                'id': item.id,
                'schedule_id': item.schedule_id,
                'title': item.title,
                'description': item.description,
                'item_type': item.item_type,
                'scheduled_date': item.scheduled_date.isoformat(),
                'days_until': days_until,
                'is_urgent': days_until <= 7,
            })
        
        return Response({
            "pet": PetSerializer(pet).data,
            "medical_history": ConsultationLogSerializer(consultations, many=True).data,
            "self_reports": SelfReportedRecordSerializer(self_reports, many=True).data,
            "vaccination_schedules": VaccinationScheduleSerializer(vacc_schedules, many=True).data,
            "upcoming_vaccines": upcoming_alerts,
        })

class LivestockViewSet(viewsets.ModelViewSet):
    queryset = Livestock.objects.all()
    serializer_class = LivestockSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['livestock_type']
    search_fields = ['name', 'livestock_type']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset.none()
        if self.request.user.role == 'veterinarian':
            return self.queryset.all()
        return self.queryset.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=['get'])
    def medical_report(self, request, pk=None):
        from django.shortcuts import get_object_or_404
        livestock = get_object_or_404(Livestock, pk=pk)
        user = request.user
        
        # Owners can always see their livestock
        is_owner = livestock.owner == user
        # Veterinarians can see if they have an appointment
        from apps.clinical.models import Appointment
        has_appointment = Appointment.objects.filter(
            livestock=livestock, 
            vet=user, 
            status__in=['Scheduled', 'Completed']
        ).exists()
        
        if not is_owner and not has_appointment and user.role != 'admin':
            return Response({"error": "Unauthorized access to medical records."}, status=403)
        
        # Fetch detailed history
        from apps.clinical.serializers import ConsultationLogSerializer, SelfReportedRecordSerializer, VaccinationScheduleSerializer
        from apps.clinical.models import VaccinationSchedule, VaccinationScheduleItem
        from datetime import date
        
        consultations = livestock.consultations.all().order_by('-date')
        self_reports = livestock.self_reports.all().order_by('-date')
        
        # Vaccination schedules for this livestock
        vacc_schedules = VaccinationSchedule.objects.filter(livestock=livestock).order_by('-created_at')
        
        # Upcoming vaccine alerts (next 90 days, not completed)
        today = date.today()
        from datetime import timedelta
        upcoming_items = VaccinationScheduleItem.objects.filter(
            schedule__livestock=livestock,
            is_completed=False,
            scheduled_date__gte=today,
            scheduled_date__lte=today + timedelta(days=90)
        ).order_by('scheduled_date')[:10]
        
        upcoming_alerts = []
        for item in upcoming_items:
            days_until = (item.scheduled_date - today).days
            upcoming_alerts.append({
                'id': item.id,
                'schedule_id': item.schedule_id,
                'title': item.title,
                'description': item.description,
                'item_type': item.item_type,
                'scheduled_date': item.scheduled_date.isoformat(),
                'days_until': days_until,
                'is_urgent': days_until <= 7,
            })
        
        return Response({
            "pet": LivestockSerializer(livestock).data,
            "medical_history": ConsultationLogSerializer(consultations, many=True).data,
            "self_reports": SelfReportedRecordSerializer(self_reports, many=True).data,
            "vaccination_schedules": VaccinationScheduleSerializer(vacc_schedules, many=True).data,
            "upcoming_vaccines": upcoming_alerts,
        })


def map_imagenet_class_to_taxon(class_name):
    class_name = class_name.lower().replace('_', ' ')
    
    dog_keywords = [
        'dog', 'terrier', 'spaniel', 'retriever', 'collie', 'hound', 'mastiff', 'shepherd',
        'corgi', 'poodle', 'pug', 'beagle', 'boxer', 'rottweiler', 'pinscher', 'schnauzer',
        'chihuahua', 'husky', 'malamute', 'dalmatian', 'pomeranian', 'spitz', 'pekinese',
        'dhole', 'dingo', 'basenji', 'chow', 'samoyed', 'keeshond', 'schipperke', 'elkhound',
        'vizsla', 'kelpie', 'groenendael', 'malinois', 'briard', 'komondor', 'kuvasz',
        'dene', 'whippet', 'saluki', 'borzoi', 'deerhound', 'wolfhound', 'weimaraner',
        'vizsla', 'redbone', 'coonhound', 'bluetick', 'walker', 'beagle', 'basenji'
    ]
    
    cat_keywords = [
        'cat', 'tabby', 'persian cat', 'siamese cat', 'angora', 'egyptian cat'
    ]
    
    wild_cat_keywords = [
        'cougar', 'panther', 'leopard', 'jaguar', 'lion', 'tiger', 'cheetah', 'snow leopard',
        'jaguarundi', 'ocelot', 'serval', 'caracal', 'bobcat', 'lynx', 'wildcat'
    ]
    
    bird_keywords = [
        'bird', 'chick', 'hen', 'rooster', 'cock', 'ostrich', 'peacock', 'macaw', 'lorikeet',
        'cockatoo', 'parrot', 'toucan', 'hornbill', 'hummingbird', 'jacamar', 'bee eater',
        'kingfisher', 'roller', 'cuckoo', 'goose', 'swan', 'duck', 'mallard', 'gander',
        'flamingo', 'spoonbill', 'ibis', 'stork', 'heron', 'egret', 'crane', 'limpkin',
        'bustard', 'plover', 'sandpiper', 'dowitcher', 'oystercatcher', 'pelican', 'gannet',
        'cormorant', 'frigatebird', 'albatross', 'petrel', 'penguin', 'loon', 'grebe',
        'auk', 'puffin', 'guillemot', 'murre', 'eagle', 'vulture', 'hawk', 'falcon',
        'owl', 'sparrow', 'finch', 'robin', 'bluebird', 'jay', 'crow', 'raven', 'magpie',
        'starling', 'thrush', 'lark', 'swallow', 'martin', 'warbler', 'vireo', 'tanager',
        'grosbeak', 'bunting', 'cardinal', 'oriole', 'blackbird', 'grackle', 'cowbird',
        'meadowlark', 'bobolink', 'mockingbird', 'catbird', 'thrasher', 'wren', 'nuthatch',
        'creeper', 'chickadee', 'titmouse', 'goldcrest', 'kinglet', 'gnatcatcher', 'dipper',
        'pipit', 'wagtail', 'waxwing', 'silky flycatcher', 'phainopepla', 'shrike', 'vireo'
    ]
    
    cattle_keywords = ['ox', 'cow', 'bull', 'bovine', 'steer', 'calf', 'yak', 'bison', 'water buffalo']
    goat_keywords = ['goat', 'sheep', 'ram', 'ewe', 'lamb', 'ibex', 'barbary sheep', 'bighorn']
    pig_keywords = ['pig', 'hog', 'boar', 'sow', 'swine']
    
    wild_keywords = [
        'elephant', 'zebra', 'kangaroo', 'koala', 'panda', 'gorilla', 'chimpanzee', 'monkey',
        'baboon', 'macaque', 'gibbon', 'langur', 'colobus', 'guenon', 'howler', 'spider monkey',
        'capuchin', 'marmoset', 'tamarins', 'lemur', 'indri', 'sifaka', 'aye aye', 'loris',
        'bushbaby', 'tarsier', 'fox', 'wolf', 'jackal', 'coyote', 'hyena', 'bear', 'badger',
        'otter', 'weasel', 'mink', 'wolverine', 'ferret', 'raccoon', 'coati', 'kinkajou',
        'panda', 'meerkat', 'mongoose', 'civet', 'genet', 'deer', 'elk', 'moose', 'caribou',
        'antelope', 'gazelle', 'impala', 'oryx', 'addax', 'kudu', 'eland', 'gnu', 'wildebeest',
        'rhinos', 'hippopotamus', 'hippo', 'giraffe', 'okapi', 'camel', 'llama', 'alpaca',
        'guanaco', 'vicuna', 'peccary', 'warthog', 'hippopotamus', 'hippo', 'whale', 'dolphin',
        'porpoise', 'seal', 'sea lion', 'walrus', 'manatee', 'dugong', 'platypus', 'echidna',
        'armadillo', 'sloth', 'anteater', 'pangolin', 'aardvark', 'rabbit', 'hare', 'pika',
        'squirrel', 'chipmunk', 'marmot', 'woodchuck', 'gopher', 'beaver', 'muskrat', 'porcupine',
        'guinea pig', 'capybara', 'chinchilla', 'nutria', 'rat', 'mouse', 'gerbil', 'hamster',
        'voles', 'lemming', 'dormouse', 'jerboa', 'kangaroo rat', 'pocket mouse', 'gundi'
    ]

    if any(kw in class_name for kw in wild_cat_keywords):
        return 'wild'
    if any(kw in class_name for kw in dog_keywords):
        return 'dog'
    if any(kw in class_name for kw in cat_keywords):
        return 'cat'
    if any(kw in class_name for kw in bird_keywords):
        return 'bird'
    if any(kw in class_name for kw in cattle_keywords):
        return 'cattle'
    if any(kw in class_name for kw in goat_keywords):
        return 'goat'
    if any(kw in class_name for kw in pig_keywords):
        return 'pig'
    if any(kw in class_name for kw in wild_keywords):
        return 'wild'
        
    return 'other'


class BreedClassifier:
    _instance = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        self.model = None
        self.breed_labels = []
        
        # Load breed labels
        labels_path = os.path.join(settings.BASE_DIR, 'breed_labels.json')
        if os.path.exists(labels_path):
            try:
                with open(labels_path, 'r') as f:
                    self.breed_labels = json.load(f)
            except Exception as e:
                print(f"Error loading breed labels: {e}")
        else:
            print(f"Breed labels file not found at {labels_path}")

        # Load pre-trained MobileNetV2
        try:
            import tensorflow as tf
            # Load standard MobileNetV2 with pre-trained ImageNet weights
            self.model = tf.keras.applications.MobileNetV2(weights='imagenet')
            print("Pre-trained ImageNet MobileNetV2 loaded successfully.")
        except Exception as e:
            print(f"Error loading pre-trained keras model: {e}")
            self.model = None

    def predict(self, pil_image, scope='all'):
        # Determine allowed taxons based on scope
        if scope == 'pet':
            allowed_taxons = ['dog', 'cat', 'bird', 'other']
        elif scope == 'livestock':
            allowed_taxons = ['cattle', 'goat', 'pig']
        else:
            allowed_taxons = ['dog', 'cat', 'bird', 'cattle', 'goat', 'pig', 'wild', 'other']

        if self.model is None:
            # Fallback mock logic using labels file
            import random
            filtered_labels = [item for item in self.breed_labels if item.get('taxon') in allowed_taxons]
            if not filtered_labels:
                filtered_labels = self.breed_labels
            
            if filtered_labels:
                item = random.choice(filtered_labels)
                return item['taxon'], item['breed']
            return "dog", "Golden Retriever"

        try:
            import numpy as np
            import tensorflow as tf
            preprocess_input = tf.keras.applications.mobilenet_v2.preprocess_input
            decode_predictions = tf.keras.applications.mobilenet_v2.decode_predictions

            # Standard pre-trained input is 224x224
            img = pil_image.resize((224, 224))
            img_array = np.array(img).astype(np.float32)
            
            # Ensure it is 3 channel RGB
            if img_array.ndim == 2:
                img_array = np.stack([img_array]*3, axis=-1)
            elif img_array.shape[-1] == 4:
                img_array = img_array[..., :3]
                
            img_array = np.expand_dims(img_array, axis=0)
            img_array = preprocess_input(img_array)

            # Predict standard ImageNet classes
            preds = self.model.predict(img_array)
            decoded = decode_predictions(preds, top=20)[0]

            # Find the top prediction that falls within the allowed taxons of the scope
            for _, label_name, prob in decoded:
                mapped_taxon = map_imagenet_class_to_taxon(label_name)
                if mapped_taxon in allowed_taxons:
                    breed = label_name.replace('_', ' ').title()
                    return mapped_taxon, breed

            # Fallback if no matching prediction: map top predicted class to first allowed taxon
            _, label_name, prob = decoded[0]
            breed = label_name.replace('_', ' ').title()
            return allowed_taxons[0], breed

        except Exception as e:
            print(f"Prediction error: {e}")
            import random
            filtered_labels = [item for item in self.breed_labels if item.get('taxon') in allowed_taxons]
            if not filtered_labels:
                filtered_labels = self.breed_labels
            if filtered_labels:
                item = random.choice(filtered_labels)
                return item['taxon'], item['breed']
            return "dog", "Golden Retriever"


class AIImageBreedAnalysisView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, *args, **kwargs):
        if 'image' not in request.FILES:
            return Response({"error": "No image file provided"}, status=status.HTTP_400_BAD_REQUEST)
        
        scope = request.query_params.get('scope', 'all')
        image_file = request.FILES['image']
        try:
            image = Image.open(image_file)
            classifier = BreedClassifier.get_instance()
            taxon, breed = classifier.predict(image, scope=scope)
            return Response({
                "taxon": taxon,
                "breed": breed
            }, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({"error": f"Invalid image format: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)


class PetInsuranceViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = PetInsuranceSerializer
    queryset = PetInsurance.objects.all()
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['pet', 'livestock']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset.none()
        user = self.request.user
        if user.role in ['veterinarian', 'admin']:
            return self.queryset.all()
        from django.db.models import Q
        return self.queryset.filter(Q(pet__owner=user) | Q(livestock__owner=user))

    def perform_create(self, serializer):
        from rest_framework.exceptions import PermissionDenied
        user = self.request.user
        pet = serializer.validated_data.get('pet')
        livestock = serializer.validated_data.get('livestock')
        if user.role != 'admin':
            if pet and pet.owner != user:
                raise PermissionDenied("You do not own this pet.")
            if livestock and livestock.owner != user:
                raise PermissionDenied("You do not own this livestock.")
        serializer.save()


class PetGalleryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = PetGallerySerializer
    queryset = PetGallery.objects.all()
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['pet', 'livestock']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset.none()
        user = self.request.user
        if user.role in ['veterinarian', 'admin']:
            return self.queryset.all()
        from django.db.models import Q
        return self.queryset.filter(Q(pet__owner=user) | Q(livestock__owner=user))

    def perform_create(self, serializer):
        from rest_framework.exceptions import PermissionDenied
        user = self.request.user
        pet = serializer.validated_data.get('pet')
        livestock = serializer.validated_data.get('livestock')
        if user.role != 'admin':
            if pet and pet.owner != user:
                raise PermissionDenied("You do not own this pet.")
            if livestock and livestock.owner != user:
                raise PermissionDenied("You do not own this livestock.")
        serializer.save()


class MedicationScheduleViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = MedicationScheduleSerializer
    queryset = MedicationSchedule.objects.all()
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['pet', 'livestock']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset.none()
        user = self.request.user
        if user.role in ['veterinarian', 'admin']:
            return self.queryset.all()
        from django.db.models import Q
        return self.queryset.filter(Q(pet__owner=user) | Q(livestock__owner=user))

    def perform_create(self, serializer):
        from rest_framework.exceptions import PermissionDenied
        user = self.request.user
        pet = serializer.validated_data.get('pet')
        livestock = serializer.validated_data.get('livestock')
        if user.role != 'admin':
            if pet and pet.owner != user:
                raise PermissionDenied("You do not own this pet.")
            if livestock and livestock.owner != user:
                raise PermissionDenied("You do not own this livestock.")
        serializer.save()


class EmergencyContactViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = EmergencyContactSerializer
    queryset = EmergencyContact.objects.all()

    def get_queryset(self):
        return EmergencyContact.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

