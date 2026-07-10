from django.urls import path
from .views import ResumeUploadView, ResumeLatestView

urlpatterns = [
    path('upload/', ResumeUploadView.as_view(), name='resume-upload'),
    path('latest/', ResumeLatestView.as_view(), name='resume-latest'),
]
