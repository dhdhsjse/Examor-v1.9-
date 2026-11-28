import { tablePatch } from "@/app/_components/table-studio/tablePreset";
import TableStudio from "@/app/_components/table-studio/TableStudio";
import type { Feature } from "@/app/_features/core/types";

// The Table Studio, full screen over the app. A new table is inserted as an ordinary table block (one step of the exam's undo history);
// the Properties panel of a table has a button that reopens the Studio on it, and Update puts the table back in its block.
export const tableStudioOverlay: Feature = {
  id: "overlay.table-studio",
  kind: "overlay",
  label: "Table Studio",
  render: ({ ctx }) => {
    const { studio, closeStudio, runTool, updateBlock } = ctx.shell;
    if (studio?.kind !== "table") return null;
    const block = studio.blockId ? ctx.doc.blocks.find((b) => b.id === studio.blockId) : undefined;
    const editing = block?.type === "table" ? block : null;
    return (
      <TableStudio
        key={studio.blockId ?? "new"}
        meta={ctx.doc.meta}
        editing={editing}
        startShape={studio.shape}
        onClose={closeStudio}
        onInsert={(table) => {
          runTool({ kind: "block", type: "table", preset: table });
          closeStudio();
        }}
        onUpdate={(table) => {
          if (editing) updateBlock(editing.id, tablePatch(table), "table-studio");
          closeStudio();
        }}
      />
    );
  },
};
