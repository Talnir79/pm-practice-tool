import { PracticeExperience } from "@/src/components/practice/practice-experience";
import {
  questionCategories,
  questionCompanies,
  questions,
} from "@/src/questions/source";

export default function PracticePage() {
  return (
    <PracticeExperience
      questions={questions}
      categories={questionCategories}
      companies={questionCompanies}
    />
  );
}
