alter table homefitness_private.exercise_programs
 drop constraint exercise_programs_exercise_check,
 add constraint exercise_programs_exercise_check check(exercise between 0 and 84);
