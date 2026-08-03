"""
API views for the Analytics app.
Provides Skill Gap analysis, Learning Recommendations, Student Performance Summary,
and Admin Cohort Clustering endpoints.
"""
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from apps.authentication.models import User
from apps.evaluation.models import Answer, CodingSubmission
from apps.interview.models import Interview
from apps.analytics.models import LearningResource, SkillGapReport, AnalyticsSnapshot
from apps.analytics.serializers import (
    SkillGapReportSerializer,
    LearningResourceSerializer,
    PerformanceSummarySerializer,
    AdminClusterOverviewSerializer,
    StudentSummarySerializer,
    AnalyticsSnapshotSerializer
)
from apps.analytics.models_ml import (
    classify_skill_gaps,
    predict_risk_status,
    cluster_students
)
from apps.analytics.gemini_service import extract_skill_gaps


class SkillGapView(APIView):
    """
    GET /api/analytics/skill-gap/
    Evaluates logged-in candidate's answer history using KNN & Gemini,
    generates/retrieves Skill Gap Report.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        force_refresh = request.query_params.get('refresh', 'false').lower() == 'true'

        # Check existing cached report if not refreshing
        if not force_refresh:
            existing = SkillGapReport.objects(user_id=user).order_by('-generated_at').first()
            if existing:
                serializer = SkillGapReportSerializer(existing)
                return Response(serializer.data)

        # Retrieve user answers
        answers = Answer.objects(user_id=user)
        if not answers:
            # Fallback for new user without answers
            report_data = {
                "weak_categories": {"Technical": {"category": "Technical", "avg_score": 60.0, "count": 0, "is_weak": True}},
                "strong_categories": {"Behavioral": {"category": "Behavioral", "avg_score": 85.0, "count": 0, "is_weak": False}},
                "at_risk": False,
                "risk_confidence": 0.1,
                "gemini_weak_tags": ["System Design", "Algorithms"],
                "gemini_strong_tags": ["Communication"],
                "gemini_focus_areas": ["Data Structures", "System Design"],
                "generated_at": None
            }
            return Response(report_data)

        # Group answers by question type / topic heuristically
        category_map = {"technical": [], "behavioral": [], "communication": []}
        eval_summaries = []

        for ans in answers:
            q_text = ans.question_text.lower()
            ans_dict = {
                "question_text": ans.question_text,
                "user_response": ans.user_response,
                "ml_final_score": ans.ml_final_score or 50.0,
                "gemini_qualitative_scores": ans.gemini_qualitative_scores or {}
            }
            eval_summaries.append(f"Q: {ans.question_text} | Score: {ans.ml_final_score} | Feedback: {ans.feedback}")

            if any(k in q_text for k in ['tell me', 'situation', 'disagree', 'describe']):
                category_map['behavioral'].append(ans_dict)
            elif any(k in q_text for k in ['explain', 'css', 'react', 'python', 'javascript', 'docker']):
                category_map['communication'].append(ans_dict)
            else:
                category_map['technical'].append(ans_dict)

        # Run KNN Classification
        gap_results = classify_skill_gaps(category_map)

        # Calculate scores for risk prediction
        all_scores = [a.ml_final_score for a in answers if a.ml_final_score is not None]
        overall_avg = sum(all_scores) / len(all_scores) if all_scores else 50.0

        tech_scores = [a['ml_final_score'] for a in category_map['technical']]
        beh_scores = [a['ml_final_score'] for a in category_map['behavioral']]
        comm_scores = [a['ml_final_score'] for a in category_map['communication']]

        risk_input = {
            "avg_technical": sum(tech_scores) / len(tech_scores) if tech_scores else overall_avg,
            "avg_behavioral": sum(beh_scores) / len(beh_scores) if beh_scores else overall_avg,
            "avg_communication": sum(comm_scores) / len(comm_scores) if comm_scores else overall_avg,
            "overall_avg": overall_avg
        }
        risk_result = predict_risk_status(risk_input)

        # Call Gemini for keyword extraction
        summary_str = "\n".join(eval_summaries[:10])
        gemini_tags = extract_skill_gaps(summary_str)

        # Save SkillGapReport
        report = SkillGapReport(
            user_id=user,
            weak_categories=gap_results['weak_categories'],
            strong_categories=gap_results['strong_categories'],
            at_risk=risk_result['at_risk'],
            risk_confidence=risk_result['confidence'],
            gemini_weak_tags=gemini_tags.get('weak_skill_tags', []),
            gemini_strong_tags=gemini_tags.get('strong_skill_tags', []),
            gemini_focus_areas=gemini_tags.get('recommended_focus_areas', [])
        )
        report.save()

        serializer = SkillGapReportSerializer(report)
        return Response(serializer.data)


class LearningRecommendationsView(APIView):
    """
    GET /api/analytics/recommendations/
    Queries LearningResource collection matching user's weak skill tags.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user

        # Get latest skill gap report or generate fallback tags
        report = SkillGapReport.objects(user_id=user).order_by('-generated_at').first()
        if report and report.gemini_weak_tags:
            target_tags = report.gemini_weak_tags
        else:
            target_tags = ["Python", "System Design", "algorithms", "Machine Learning", "React", "Docker"]

        # Search matching resources
        # Query Mongo for any matching skill_tags (case-insensitive substring matching)
        query_tags = [t.lower() for t in target_tags]
        
        resources = LearningResource.objects()
        matched = []

        for r in resources:
            r_tags = [t.lower() for t in r.skill_tags]
            # Calculate match score
            if any(qt in tag for qt in query_tags for tag in r_tags):
                matched.append(r)

        if not matched:
            # Fallback to returning top curated items
            matched = list(resources[:6])

        serializer = LearningResourceSerializer(matched[:8], many=True)
        return Response({
            "target_weak_skills": target_tags,
            "recommendations": serializer.data
        })


class PerformanceSummaryView(APIView):
    """
    GET /api/analytics/performance-summary/
    Returns user aggregate score statistics & category breakdown for Recharts rendering.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        answers = Answer.objects(user_id=user)
        interviews = Interview.objects(user_id=user)

        if not answers:
            return Response({
                "overall_avg_score": 0.0,
                "total_interviews": len(interviews),
                "total_answers": 0,
                "strongest_category": "N/A",
                "weakest_category": "N/A",
                "at_risk": False,
                "category_scores": {"Technical": 0.0, "Behavioral": 0.0, "Communication": 0.0},
                "skill_radar": [
                    {"category": "Technical", "score": 0.0, "total_answers": 0},
                    {"category": "Behavioral", "score": 0.0, "total_answers": 0},
                    {"category": "Communication", "score": 0.0, "total_answers": 0},
                    {"category": "System Design", "score": 0.0, "total_answers": 0},
                ],
                "recent_trend": []
            })

        # Calculate metrics
        categories = {
            "Technical": [],
            "Behavioral": [],
            "Communication": [],
            "System Design": []
        }

        recent_trend = []
        for ans in answers.order_by('submitted_at'):
            q_text = ans.question_text.lower()
            sc = ans.ml_final_score or 50.0

            if 'system design' in q_text or 'url shortener' in q_text or 'microservices' in q_text:
                categories["System Design"].append(sc)
            elif any(k in q_text for k in ['tell me', 'situation', 'disagree', 'describe']):
                categories["Behavioral"].append(sc)
            elif any(k in q_text for k in ['explain', 'css', 'react', 'python', 'javascript']):
                categories["Communication"].append(sc)
            else:
                categories["Technical"].append(sc)

            recent_trend.append({
                "date": ans.submitted_at.strftime("%b %d"),
                "score": sc,
                "question": ans.question_text[:30] + "..."
            })

        category_scores = {}
        skill_radar = []

        for cat, sc_list in categories.items():
            avg = round(float(sum(sc_list) / len(sc_list)), 1) if sc_list else 65.0
            category_scores[cat] = avg
            skill_radar.append({
                "category": cat,
                "score": avg,
                "total_answers": len(sc_list)
            })

        all_scores = [a.ml_final_score for a in answers if a.ml_final_score is not None]
        overall_avg = round(float(sum(all_scores) / len(all_scores)), 1) if all_scores else 0.0

        sorted_cats = sorted(category_scores.items(), key=lambda x: x[1], reverse=True)
        strongest = sorted_cats[0][0] if sorted_cats else "N/A"
        weakest = sorted_cats[-1][0] if sorted_cats else "N/A"

        return Response({
            "overall_avg_score": overall_avg,
            "total_interviews": len(interviews),
            "total_answers": len(answers),
            "strongest_category": strongest,
            "weakest_category": weakest,
            "at_risk": overall_avg < 68.0,
            "category_scores": category_scores,
            "skill_radar": skill_radar,
            "recent_trend": recent_trend[-10:] # Last 10 answers
        })


class AdminClustersView(APIView):
    """
    GET /api/analytics/admin/clusters/
    Aggregates all student performance metrics, runs K-Means clustering,
    returns grouped cohort statistics.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'admin':
            return Response({"detail": "Admin authorization required."}, status=status.HTTP_403_FORBIDDEN)

        students = User.objects(role='student')
        student_records = []

        for student in students:
            s_answers = Answer.objects(user_id=student)
            s_interviews = Interview.objects(user_id=student)

            tech_sc = []
            beh_sc = []
            comm_sc = []
            all_sc = []

            for ans in s_answers:
                sc = ans.ml_final_score or 50.0
                all_sc.append(sc)
                q_text = ans.question_text.lower()
                if any(k in q_text for k in ['tell me', 'situation', 'disagree', 'describe']):
                    beh_sc.append(sc)
                elif any(k in q_text for k in ['explain', 'css', 'react', 'python', 'javascript']):
                    comm_sc.append(sc)
                else:
                    tech_sc.append(sc)

            avg_t = round(float(sum(tech_sc) / len(tech_sc)), 1) if tech_sc else 65.0
            avg_b = round(float(sum(beh_sc) / len(beh_sc)), 1) if beh_sc else 70.0
            avg_c = round(float(sum(comm_sc) / len(comm_sc)), 1) if comm_sc else 68.0
            overall = round(float(sum(all_sc) / len(all_sc)), 1) if all_sc else 65.0

            student_records.append({
                "id": str(student.id),
                "email": student.email,
                "full_name": student.full_name,
                "target_job": student.target_job or "Software Engineer",
                "avg_technical": avg_t,
                "avg_behavioral": avg_b,
                "avg_communication": avg_c,
                "overall_avg": overall,
                "interview_count": len(s_interviews),
                "at_risk": overall < 68.0 or avg_t < 60.0
            })

        # Run K-Means Clustering
        clustered = cluster_students(student_records)

        # Group by cluster_id
        clusters_grouped = {}
        for s in clustered:
            cid = s['cluster_id']
            if cid not in clusters_grouped:
                clusters_grouped[cid] = {
                    "cluster_id": cid,
                    "cluster_label": s['cluster_label'],
                    "students": [],
                    "scores": []
                }
            clusters_grouped[cid]["students"].append(s)
            clusters_grouped[cid]["scores"].append(s["overall_avg"])

        clusters_list = []
        for cid, data in sorted(clusters_grouped.items()):
            avg_sc = round(float(sum(data["scores"]) / len(data["scores"])), 1) if data["scores"] else 0.0
            clusters_list.append({
                "cluster_id": cid,
                "cluster_label": data["cluster_label"],
                "student_count": len(data["students"]),
                "avg_score": avg_sc,
                "students": data["students"]
            })

        return Response({
            "total_students": len(students),
            "clusters": clusters_list
        })


class AdminStudentsView(APIView):
    """
    GET /api/analytics/admin/students/
    List all students with individual performance metrics.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'admin':
            return Response({"detail": "Admin authorization required."}, status=status.HTTP_403_FORBIDDEN)

        students = User.objects(role='student')
        student_records = []

        for student in students:
            s_answers = Answer.objects(user_id=student)
            s_interviews = Interview.objects(user_id=student)
            all_sc = [a.ml_final_score for a in s_answers if a.ml_final_score is not None]
            overall = round(float(sum(all_sc) / len(all_sc)), 1) if all_sc else 65.0

            student_records.append({
                "id": str(student.id),
                "email": student.email,
                "full_name": student.full_name,
                "target_job": student.target_job or "Developer",
                "avg_technical": overall,
                "avg_behavioral": overall,
                "avg_communication": overall,
                "overall_avg": overall,
                "interview_count": len(s_interviews),
                "at_risk": overall < 68.0
            })

        clustered = cluster_students(student_records)
        serializer = StudentSummarySerializer(clustered, many=True)
        return Response(serializer.data)


class SnapshotView(APIView):
    """
    GET /api/analytics/snapshot/
    Retrieves or generates pre-aggregated AnalyticsSnapshot for fast dashboard rendering.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        force_refresh = request.query_params.get('refresh', 'false').lower() == 'true'

        if not force_refresh:
            existing = AnalyticsSnapshot.objects(
                user_id=user,
                snapshot_type='cumulative',
                period_label='all-time'
            ).order_by('-generated_at').first()
            if existing:
                serializer = AnalyticsSnapshotSerializer(existing)
                return Response(serializer.data)

        # Aggregate data from Answer, CodingSubmission, Interview
        answers = Answer.objects(user_id=user)
        interviews = Interview.objects(user_id=user)
        coding_subs = CodingSubmission.objects(user_id=user)

        answers = Answer.objects(user_id=user)
        interviews = Interview.objects(user_id=user)
        coding_subs = CodingSubmission.objects(user_id=user)

        if not force_refresh:
            existing = AnalyticsSnapshot.objects(
                user_id=user,
                snapshot_type='cumulative',
                period_label='all-time'
            ).order_by('-generated_at').first()
            # Force recalculation if existing snapshot has stale default dummy score for a user with no answers
            if existing and not (len(answers) == 0 and existing.average_score > 0):
                serializer = AnalyticsSnapshotSerializer(existing)
                data = serializer.data
                total_coding = len(coding_subs)
                coding_passed = sum(c.total_passed for c in coding_subs)
                coding_cases = sum(c.total_cases for c in coding_subs)
                coding_pass_rate = round((coding_passed / coding_cases * 100), 1) if coding_cases > 0 else 0.0
                data["coding_stats"] = {
                    "total_submissions": total_coding,
                    "total_passed": coding_passed,
                    "total_cases": coding_cases,
                    "pass_rate": coding_pass_rate
                }
                return Response(data)

        # Compute category scores
        categories = {
            "Technical": [],
            "Behavioral": [],
            "Communication": [],
            "System Design": []
        }

        for ans in answers:
            sc = ans.ml_final_score or 0.0
            q_text = ans.question_text.lower()
            if 'system design' in q_text or 'microservices' in q_text:
                categories["System Design"].append(sc)
            elif any(k in q_text for k in ['tell me', 'situation', 'disagree', 'describe']):
                categories["Behavioral"].append(sc)
            elif any(k in q_text for k in ['explain', 'css', 'react', 'python', 'javascript']):
                categories["Communication"].append(sc)
            else:
                categories["Technical"].append(sc)

        metrics = {}
        skill_breakdown = []
        for cat, sc_list in categories.items():
            avg_sc = round(float(sum(sc_list) / len(sc_list)), 1) if sc_list else 0.0
            metrics[cat.lower().replace(" ", "_")] = avg_sc
            skill_breakdown.append({
                "skill": cat,
                "score": avg_sc,
                "trend": "stable" if not sc_list else ("up" if avg_sc >= 75 else "stable" if avg_sc >= 60 else "down")
            })

        all_ans_scores = [a.ml_final_score for a in answers if a.ml_final_score is not None]
        overall_avg = round(float(sum(all_ans_scores) / len(all_ans_scores)), 1) if all_ans_scores else 0.0
        cluster_label = "Target Candidate" if (answers and overall_avg >= 70) else ("Developing" if answers else "New Candidate")

        # Compute coding stats
        total_coding = len(coding_subs)
        coding_passed = sum(c.total_passed for c in coding_subs)
        coding_cases = sum(c.total_cases for c in coding_subs)
        coding_pass_rate = round((coding_passed / coding_cases * 100), 1) if coding_cases > 0 else 0.0

        coding_stats = {
            "total_submissions": total_coding,
            "total_passed": coding_passed,
            "total_cases": coding_cases,
            "pass_rate": coding_pass_rate
        }

        # Save or update snapshot doc
        from datetime import datetime
        snapshot = AnalyticsSnapshot.objects(
            user_id=user,
            snapshot_type='cumulative',
            period_label='all-time'
        ).first()

        if snapshot:
            snapshot.metrics = metrics
            snapshot.interview_count = len(interviews)
            snapshot.average_score = overall_avg
            snapshot.skill_breakdown = skill_breakdown
            snapshot.cluster_label = cluster_label
            snapshot.generated_at = datetime.utcnow()
        else:
            snapshot = AnalyticsSnapshot(
                user_id=user,
                snapshot_type='cumulative',
                period_label='all-time',
                metrics=metrics,
                interview_count=len(interviews),
                average_score=overall_avg,
                skill_breakdown=skill_breakdown,
                cluster_label="Target Candidate",
                generated_at=datetime.utcnow()
            )

        snapshot.save()

        data = AnalyticsSnapshotSerializer(snapshot).data
        data["coding_stats"] = coding_stats
        return Response(data)

