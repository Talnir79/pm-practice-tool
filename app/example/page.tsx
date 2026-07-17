import { ExampleCoach } from "@/src/components/example/example-coach";
import { questions } from "@/src/questions/source";

export default function ExamplePage() {
  return <ExampleCoach questions={questions} />;
}
