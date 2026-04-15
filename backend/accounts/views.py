import json
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.forms import PasswordResetForm
from django.core.mail import send_mail
from django.http import JsonResponse
from django.contrib.sites.shortcuts import get_current_site
from django.template.loader import render_to_string
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes
from django.contrib.auth.tokens import default_token_generator
from django.views.decorators.csrf import csrf_exempt
from django.conf import settings



@csrf_exempt
def signup(request): 
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            username = data.get('username')
            password = data.get('password')
            email = data.get('email')
            is_business = data.get('is_business', False)
            
            # Create user
            user = User.objects.create_user(
                username=username, 
                password=password,
                email=email,
                is_staff=is_business,
                is_active=False  # No login until email is verified
            )
            
            token = default_token_generator.make_token(user)
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            verify_url = f"http://localhost:5173/verify-email/{uid}/{token}/"

            send_mail(
                "Verify your email",
                f"""
                Hi {username},

                Please verify your email to activate your account:

                {verify_url}

                This link expires in 24 hours.
                """,
                settings.DEFAULT_FROM_EMAIL,
                [email],
                fail_silently=False,
            )

            return JsonResponse({
                'message': 'Account created! Please check your email to verify your account.',
                'is_business': is_business,
            }, status=201)

        except Exception as e:
            print(f"Error during signup: {str(e)}")
            # If it's a unique constraint error (like username/email taken)
            if "UNIQUE constraint failed" in str(e) or "already exists" in str(e):
                return JsonResponse({'error': 'A user with that username already exists!!'}, status=500)
            
            # Delete the user if mail sending failed so they can try again
            if 'user' in locals():
                user.delete()
                
            return JsonResponse({'error': f'Failed to create account: {str(e)}'}, status=500)

    return JsonResponse({'error': 'Invalid request method'}, status=400)



@csrf_exempt
def user_login(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            username = data.get('username')
            password = data.get('password')
            is_business_login = data.get('is_business', False)  # New field
            
            user = authenticate(request, username=username, password=password)
            
            if user is not None:
            
                # verify emails
                if not user.is_active:
                    return JsonResponse({'error': 'Please verify your email before logging in.'}, status=403)

                # check if business account matches login type
                if is_business_login and not user.is_staff:
                    return JsonResponse({'error': 'Not a business account'}, status=403)
                    
                if not is_business_login and user.is_staff:
                    return JsonResponse({'error': 'Business account must use business login'}, status=403)
                
                login(request, user)
                token = default_token_generator.make_token(user)
                return JsonResponse({
                    'message': 'Logged in successfully!',
                    'token': token,
                    'is_business': user.is_staff
                })
            else:
                return JsonResponse({'error': 'Invalid credentials'}, status=401)

        except Exception as e:
            print(f"Error during login: {str(e)}")
            return JsonResponse({'error': str(e)}, status=500)

    return JsonResponse({'error': 'Invalid request method'}, status=400)

@csrf_exempt
def user_logout(request):
    logout(request)
    return JsonResponse({'message': 'Logged out successfully!'})

@csrf_exempt
def verify_email(request, uidb64, token):
    print("VERIFY EMAIL HIT", uidb64, token)

    try:
        uid = urlsafe_base64_decode(uidb64).decode()
        user = User.objects.get(pk=uid)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        return JsonResponse({'error': 'Invalid verification link'}, status=400)

    if user.is_active:
        return JsonResponse({'message': 'Email already verified'}, status=200)

    if default_token_generator.check_token(user, token):
        user.is_active = True
        user.save()
        login(request, user)  # Auto-login after verification
        return JsonResponse({
            'message': 'Email verified successfully!',
            'is_business': user.is_staff,
        }, status=200)

    return JsonResponse({'error': 'Link is invalid or has expired'}, status=400)


@csrf_exempt
def password_reset(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            email = data.get('email')
            print("RECEIVED THIS: ", email)

            if email:
                if not User.objects.filter(email=email).exists():
                    return JsonResponse({'error': 'No user with this email address'}, status=404)
                
                user = User.objects.get(email=email)
                
                token = default_token_generator.make_token(user)
                uid = urlsafe_base64_encode(force_bytes(user.pk))
                
                frontend_url = "http://localhost:5173" 
                reset_url = f"{frontend_url}/reset-password-confirm/{uid}/{token}/"
                
                subject = "Password Reset Request"
                message = f"""
Hello {user.username},

You're receiving this email because you requested a password reset for your account.

Please go to the following page and choose a new password:

{reset_url}

Thanks for using our site!
                """
                
                # Send the email
                send_mail(
                    subject,
                    message,
                    settings.DEFAULT_FROM_EMAIL,
                    [user.email],
                    fail_silently=False,
                )
                
                return JsonResponse({'message': 'Password reset email has been sent'})
            else:
                return JsonResponse({'error': 'Email is required'}, status=400)
                
        except Exception as e:
            print(f"Error in password reset: {str(e)}")
            return JsonResponse({'error': f'An error occurred: {str(e)}'}, status=500)
            
    return JsonResponse({'error': 'Invalid request method'}, status=400)


@csrf_exempt
def password_reset_confirm(request, uidb64, token):
    if request.method == 'POST':
        try:
            uid = urlsafe_base64_decode(uidb64).decode()
            user = User.objects.get(pk=uid)
            
            if default_token_generator.check_token(user, token):
                data = json.loads(request.body)
                new_password = data.get('new_password')
                
                if new_password:
                    user.set_password(new_password)
                    user.save()
                    
                    return JsonResponse({'message': 'Password has been reset successfully'})
                else:
                    return JsonResponse({'error': 'New password is required'}, status=400)
            else:
                return JsonResponse({'error': 'Invalid reset link'}, status=400)
                
        except (TypeError, ValueError, OverflowError, User.DoesNotExist) as e:
            print(f"Error in password reset confirm: {str(e)}")
            return JsonResponse({'error': 'Invalid reset link'}, status=400)
            
    return JsonResponse({'error': 'Invalid request method'}, status=400)




@csrf_exempt
def check_auth_status(request):
    if request.method == 'GET':
        try:
            print("\n--- Checking auth status ---")  # Debug separator
            
            # Print whether the user is authenticated
            print(f"User is authenticated: {request.user.is_authenticated}")
            
            if request.user.is_authenticated:
                # Print user details
                print(f"Username: {request.user.username}")
                print(f"Email: {request.user.email}")
                print(f"Staff?: {request.user.is_staff}")
                print(f"Id: {request.user.id}")

                
                return JsonResponse({
                    'isLoggedIn': True,
                    'username': request.user.username,
                    'email': request.user.email,
                    'is_staff': request.user.is_staff,
                    'user_id': request.user.id
                })
            else:
                print("User is not authenticated")
                return JsonResponse({
                    'isLoggedIn': False,
                    'username': None,
                    'email': None
                })
                
        except Exception as e:
            print(f"\nError in check_auth_status: {str(e)}")  # Print any errors
            return JsonResponse({
                'error': str(e),
                'isLoggedIn': False,
                'username': None,
                'email': None
            }, status=500)
    
    print("\nInvalid request method - Expected GET")  # Debug wrong method
    return JsonResponse({'error': 'Invalid request method'}, status=400)