"""PrepNest URL Configuration"""
from django.urls import path, include

urlpatterns = [
    path('api/auth/', include('apps.authentication.urls')),
    path('api/resume/', include('apps.resume.urls')),
    path('api/interview/', include('apps.interview.urls')),
    path('api/evaluation/', include('apps.evaluation.urls')),
    path('api/analytics/', include('apps.analytics.urls')),
    path('api/sandbox/', include('apps.sandbox.urls')),
]
