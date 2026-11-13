import MyExams from "@/app/_components/history/MyExams";
import type { Feature } from "@/app/_features/core/types";

export const myExamsOverlay: Feature = {
  id: "overlay.my-exams",
  kind: "overlay",
  label: "My exams",
  render: ({ ctx }) =>
    ctx.shell.myExams ? (
      <MyExams
        currentId={ctx.shell.fullDoc.examId}
        flush={ctx.shell.flushSave}
        onOpen={ctx.shell.openSavedExam}
        onRenameCurrent={ctx.shell.setTitle}
        onNew={() => {
          ctx.shell.closeMyExams();
          ctx.shell.newExam();
        }}
        onClose={ctx.shell.closeMyExams}
      />
    ) : null,
};
