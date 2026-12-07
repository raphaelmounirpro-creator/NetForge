import { checkLessonAnswer, type Lesson, type LessonQuestion } from "@netforge/engine";
import { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { messages } from "../../i18n";
import { lessonAnswer, useLessonProgress, type QuizKey } from "./progress";

const t = messages.lessons;

function Question({ question, previousAnswer, onAnswer }: {
  question: LessonQuestion;
  previousAnswer: number | undefined;
  onAnswer: (choice: number) => void;
}) {
  const name = useId();
  const [selected, setSelected] = useState(previousAnswer);
  const feedback = previousAnswer === undefined ? null : checkLessonAnswer(question, previousAnswer);
  return (
    <form className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4" onSubmit={(event) => {
      event.preventDefault();
      if (selected !== undefined) onAnswer(selected);
    }}>
      <fieldset className="min-w-0 space-y-1">
        <legend className="mb-2 font-medium text-text">{question.prompt}</legend>
        {question.choices.map((choice, index) => (
          <label key={choice} className="flex min-h-9 cursor-pointer items-start gap-3 rounded-sm py-1 text-sm text-text">
            <input type="radio" name={name} checked={selected === index} onChange={() => { setSelected(index); }} className="mt-1 shrink-0" />
            <span>{choice}</span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" size="sm" disabled={selected === undefined} className="self-start">{t.check}</Button>
      <div aria-live="polite" aria-atomic="true">
        {feedback && (
          <div className="space-y-1 border-l-2 border-border-strong pl-3 text-sm text-text">
            <p className="font-semibold">{feedback.correct ? t.correct : t.incorrect}</p>
            {!feedback.correct && <p><strong>{t.solution}</strong> · {question.choices[question.correct]}</p>}
            <p>{feedback.explanation}</p>
          </div>
        )}
      </div>
    </form>
  );
}

export function LessonQuiz({ lessonId, quiz, quizKey }: {
  lessonId: string;
  quiz: Lesson["quiz"];
  quizKey: QuizKey;
}) {
  const progress = useLessonProgress((state) => state.progress[lessonId]);
  const save = useLessonProgress((state) => state.saveAnswer);
  return (
    <div className="grid gap-3">
      {quiz.context && <p className="rounded-md border border-border p-3 text-sm leading-relaxed text-text">{quiz.context}</p>}
      {quiz.questions.map((question, index) => {
        const answer = lessonAnswer(progress, quizKey, index);
        return <Question
          key={question.prompt}
          question={question}
          previousAnswer={answer !== undefined && answer < question.choices.length ? answer : undefined}
          onAnswer={(choice) => { save(lessonId, quizKey, index, choice); }}
        />;
      })}
    </div>
  );
}
