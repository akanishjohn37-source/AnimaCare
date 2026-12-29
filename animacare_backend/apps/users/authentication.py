import jwt
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import authentication
from rest_framework import exceptions

User = get_user_model()
SECRET = settings.SECRET_KEY


class CustomJWTAuthentication(authentication.BaseAuthentication):
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')

        if not auth_header:
            return None

        if not auth_header.startswith('Bearer '):
            return None

        try:
            token = auth_header.split(' ', 1)[1]
            payload = jwt.decode(token, SECRET, algorithms=['HS256'])
            if payload.get('token_type') != 'access':
                raise exceptions.AuthenticationFailed('Invalid token type')
            user = User.objects.get(id=payload['user_id'])
        except (jwt.ExpiredSignatureError, jwt.DecodeError, KeyError, User.DoesNotExist):
            raise exceptions.AuthenticationFailed('Invalid or expired token')

        if not user.is_active or user.account_status != 'active':
            raise exceptions.AuthenticationFailed('Account is inactive or not approved')

        return (user, None)
