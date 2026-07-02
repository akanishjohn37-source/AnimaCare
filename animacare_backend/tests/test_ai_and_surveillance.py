from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from django.core.files.uploadedfile import SimpleUploadedFile
from apps.users.views import generate_tokens
from apps.citizens.models import Pet, SOSAlert
from apps.clinical.models import ConsultationLog, SelfReportedRecord
from datetime import date

User = get_user_model()

@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    CHANNEL_LAYERS={'default': {'BACKEND': 'channels.layers.InMemoryChannelLayer'}}
)
class AIAnaSurveillanceTests(TestCase):
    """Test Suite: AI Breed Identification & Public Health SOS Alerts."""

    def setUp(self):
        self.client = APIClient()

        # Create active citizen
        self.citizen = User.objects.create_user(
            username='citizen_user', email='citizen@test.com',
            password='OwnerPass123!', role='citizen', account_status='active',
            zone='Kollam Corporation'
        )
        self.citizen_token = generate_tokens(self.citizen)['access']

        # Create veterinarian
        self.vet = User.objects.create_user(
            username='vet_user', email='vet@test.com',
            password='VetPass123!', role='veterinarian', account_status='active',
            zone='Thiruvananthapuram Corporation'
        )
        self.vet_token = generate_tokens(self.vet)['access']

        # Create a pet for tests
        self.pet = Pet.objects.create(
            owner=self.citizen,
            name='Leo',
            species='Dog',
            breed='Beagle',
            gender='Male',
            health_status='Healthy'
        )

    def test_ai_breed_analysis_pet_scope(self):
        """API: AI Breed Classification with pet scope returns only pet taxons."""
        import io
        from PIL import Image
        file_obj = io.BytesIO()
        image = Image.new("RGB", (100, 100), color="red")
        image.save(file_obj, format="JPEG")
        file_obj.seek(0)
        mock_image = SimpleUploadedFile(
            name='test_pet.jpg',
            content=file_obj.read(),
            content_type='image/jpeg'
        )

        response = self.client.post(
            '/api/citizens/analyze-photo/?scope=pet',
            {'image': mock_image},
            format='multipart',
            HTTP_AUTHORIZATION=f'Bearer {self.citizen_token}'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertIn('taxon', data)
        self.assertIn('breed', data)
        self.assertIn(data['taxon'], ['dog', 'cat', 'bird', 'other'])

    def test_ai_breed_analysis_livestock_scope(self):
        """API: AI Breed Classification with livestock scope returns only livestock taxons."""
        import io
        from PIL import Image
        file_obj = io.BytesIO()
        image = Image.new("RGB", (100, 100), color="red")
        image.save(file_obj, format="JPEG")
        file_obj.seek(0)
        mock_image = SimpleUploadedFile(
            name='test_livestock.jpg',
            content=file_obj.read(),
            content_type='image/jpeg'
        )

        response = self.client.post(
            '/api/citizens/analyze-photo/?scope=livestock',
            {'image': mock_image},
            format='multipart',
            HTTP_AUTHORIZATION=f'Bearer {self.citizen_token}'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertIn('taxon', data)
        self.assertIn('breed', data)
        self.assertIn(data['taxon'], ['cattle', 'goat', 'pig'])

    def test_ai_breed_analysis_all_scope(self):
        """API: AI Breed Classification with all/default scope returns any taxon."""
        import io
        from PIL import Image
        file_obj = io.BytesIO()
        image = Image.new("RGB", (100, 100), color="red")
        image.save(file_obj, format="JPEG")
        file_obj.seek(0)
        mock_image = SimpleUploadedFile(
            name='test_all.jpg',
            content=file_obj.read(),
            content_type='image/jpeg'
        )

        response = self.client.post(
            '/api/citizens/analyze-photo/?scope=all',
            {'image': mock_image},
            format='multipart',
            HTTP_AUTHORIZATION=f'Bearer {self.citizen_token}'
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.json()
        self.assertIn('taxon', data)
        self.assertIn('breed', data)
        self.assertIn(data['taxon'], ['dog', 'cat', 'bird', 'cattle', 'goat', 'pig', 'wild', 'other'])

    def test_ai_breed_analysis_missing_image(self):
        """API: AI Breed Classification fails when image is missing."""
        response = self.client.post(
            '/api/citizens/analyze-photo/',
            {},
            format='multipart',
            HTTP_AUTHORIZATION=f'Bearer {self.citizen_token}'
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_consultation_log_zoonotic_disease_alert_trigger(self):
        """Surveillance: ConsultationLog save triggers SOSAlert when zoonotic_disease_flag is set."""
        initial_sos_count = SOSAlert.objects.filter(alert_type='disease_report').count()

        # Create ConsultationLog flag
        ConsultationLog.objects.create(
            pet=self.pet,
            attending_vet=self.vet,
            zoonotic_disease_flag='Rabies Virus Detected',
            health_status='Sick'
        )

        # SOSAlert should be created
        self.assertEqual(
            SOSAlert.objects.filter(alert_type='disease_report').count(),
            initial_sos_count + 1
        )
        alert = SOSAlert.objects.filter(alert_type='disease_report').last()
        self.assertEqual(alert.municipality, 'Kollam Corporation')
        self.assertEqual(alert.location, '8.8932,76.6141')
        self.assertEqual(alert.animal_description, 'Clinical Report: Rabies Virus Detected')

    def test_consultation_log_no_alert_trigger(self):
        """Surveillance: ConsultationLog save does not trigger SOSAlert when zoonotic_disease_flag is empty."""
        initial_sos_count = SOSAlert.objects.filter(alert_type='disease_report').count()

        ConsultationLog.objects.create(
            pet=self.pet,
            attending_vet=self.vet,
            zoonotic_disease_flag='',
            health_status='Healthy'
        )

        self.assertEqual(
            SOSAlert.objects.filter(alert_type='disease_report').count(),
            initial_sos_count
        )

    def test_self_reported_record_keyword_alert_trigger(self):
        """Surveillance: SelfReportedRecord save triggers SOSAlert when description contains zoonotic keywords."""
        initial_sos_count = SOSAlert.objects.filter(alert_type='disease_report').count()

        SelfReportedRecord.objects.create(
            pet=self.pet,
            title='Sick dog',
            date=date.today(),
            description='Dog is showing signs of Rabies.'
        )

        self.assertEqual(
            SOSAlert.objects.filter(alert_type='disease_report').count(),
            initial_sos_count + 1
        )
        alert = SOSAlert.objects.filter(alert_type='disease_report').last()
        self.assertEqual(alert.municipality, 'Kollam Corporation')
        self.assertEqual(alert.location, '8.8932,76.6141')
        self.assertEqual(alert.animal_description, 'Self-Report: Rabies')

    def test_self_reported_record_no_keyword_no_alert(self):
        """Surveillance: SelfReportedRecord save does not trigger SOSAlert when no keywords match."""
        initial_sos_count = SOSAlert.objects.filter(alert_type='disease_report').count()

        SelfReportedRecord.objects.create(
            pet=self.pet,
            title='Just checking',
            date=date.today(),
            description='Just a normal checkup description.'
        )

        self.assertEqual(
            SOSAlert.objects.filter(alert_type='disease_report').count(),
            initial_sos_count
        )
