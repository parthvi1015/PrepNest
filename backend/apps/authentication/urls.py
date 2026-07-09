"""Authentication URL patterns."""
from django.urls import path
from apps.authentication import views

urlpatterns = [
    path('signup/', views.SignupView.as_view(), name='auth-signup'),
    path('verify-otp/', views.VerifyOTPView.as_view(), name='auth-verify-otp'),
    path('login/', views.LoginView.as_view(), name='auth-login'),
    path('refresh/', views.TokenRefreshView.as_view(), name='auth-refresh'),
    path('logout/', views.LogoutView.as_view(), name='auth-logout'),
    path('profile/', views.ProfileView.as_view(), name='auth-profile'),
    path('resend-otp/', views.ResendOTPView.as_view(), name='auth-resend-otp'),
]
