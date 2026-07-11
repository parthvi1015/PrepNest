"""Interview app URL routing."""
from django.urls import path
from apps.interview.views import (
    InterviewCreateView,
    InterviewListView,
    InterviewDetailView,
    InterviewRegenerateView,
    InterviewCompleteView
)

urlpatterns = [
    path('create/', InterviewCreateView.as_view(), name='interview-create'),
    path('list/', InterviewListView.as_view(), name='interview-list'),
    path('<str:interview_id>/', InterviewDetailView.as_view(), name='interview-detail'),
    path('<str:interview_id>/regenerate/', InterviewRegenerateView.as_view(), name='interview-regenerate'),
    path('<str:interview_id>/complete/', InterviewCompleteView.as_view(), name='interview-complete'),
]
