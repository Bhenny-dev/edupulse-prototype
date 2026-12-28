-- Row-level policies hide the real sizes from the planner, so it expected one enrollment and one class-list row and
-- compared every pair (11.7 s for 2,988 enrollments, past the 8 s limit of a signed-in request). Matching by hash
-- keeps the same rows and the same policies; only the join method changes.
ALTER FUNCTION public.edupulse_management_home(text,boolean) SET enable_nestloop=off;
