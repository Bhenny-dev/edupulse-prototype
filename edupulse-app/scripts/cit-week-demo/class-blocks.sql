WITH eligible AS (
 SELECT c.id,c.course_code,c.course_title,c.syllabus_id,c.instructor_id
 FROM public.edupulse_courses c JOIN auth.users u ON u.id=c.instructor_id
 WHERE c.active AND c.academic_year='2026-2027' AND edupulse_private.canonical_semester(c.semester)='1st Semester'
 AND u.raw_app_meta_data->>'role'='instructor' AND coalesce(u.raw_app_meta_data->>'suspended','false')<>'true' AND (u.banned_until IS NULL OR u.banned_until<now())
), blocks AS (
 SELECT c.id,c.course_code,c.course_title,c.syllabus_id,c.instructor_id,e.block_section,count(*) AS students
 FROM eligible c JOIN public.edupulse_enrollments e ON e.course_id=c.id AND NOT e.suspended JOIN auth.users u ON lower(u.email)=e.student_email AND u.raw_app_meta_data->>'role'='student' AND coalesce(u.raw_app_meta_data->>'suspended','false')<>'true' AND (u.banned_until IS NULL OR u.banned_until<now())
 GROUP BY 1,2,3,4,5,6
)
SELECT DISTINCT b.course_code,b.course_title, b.block_section AS block FROM blocks b ORDER BY 1,3;
