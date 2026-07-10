"""PrepNest URL Configuration"""
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('api/auth/', include('apps.authentication.urls')),
    path('api/resume/', include('apps.resume.urls')),
    path('api/interview/', include('apps.interview.urls')),
    path('api/evaluation/', include('apps.evaluation.urls')),
    path('api/analytics/', include('apps.analytics.urls')),
    path('api/sandbox/', include('apps.sandbox.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
