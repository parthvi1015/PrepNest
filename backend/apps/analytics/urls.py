"""
Analytics app URL Configuration.
"""
from django.urls import path
from apps.analytics.views import (
    SkillGapView,
    LearningRecommendationsView,
    PerformanceSummaryView,
    AdminClustersView,
    AdminStudentsView,
    SnapshotView
)

urlpatterns = [
    path('snapshot/', SnapshotView.as_view(), name='snapshot'),
    path('skill-gap/', SkillGapView.as_view(), name='skill-gap'),
    path('recommendations/', LearningRecommendationsView.as_view(), name='learning-recommendations'),
    path('performance-summary/', PerformanceSummaryView.as_view(), name='performance-summary'),
    path('admin/clusters/', AdminClustersView.as_view(), name='admin-clusters'),
    path('admin/students/', AdminStudentsView.as_view(), name='admin-students'),
]

