import MoleculeStudio from "@/app/_components/molecule/MoleculeStudio";
import { moleculeImage, moleculePreset } from "@/app/_components/molecule/moleculePreset";
import type { Feature } from "@/app/_features/core/types";

// The Molecule Studio: a new molecule is inserted as an image block that carries its molecule data,
// and double-clicking such a block reopens it here to update it.
export const moleculeOverlay: Feature = {
  id: "overlay.molecule",
  kind: "overlay",
  label: "Molecule Studio",
  render: ({ ctx }) => {
    const { studio, closeStudio, runTool, updateBlock } = ctx.shell;
    if (studio?.kind !== "molecule") return null;
    const block = studio.blockId ? ctx.doc.blocks.find((b) => b.id === studio.blockId) : undefined;
    const editing = block?.type === "image" ? (block.molecule ?? null) : null;
    return (
      <MoleculeStudio
        key={studio.blockId ?? "new"}
        editing={editing}
        onClose={closeStudio}
        onInsert={(m) => {
          runTool({ kind: "block", type: "image", preset: moleculePreset(m) });
          closeStudio();
        }}
        onUpdate={(m) => {
          if (block) {
            const img = moleculeImage(m);
            updateBlock(block.id, { src: img.src, ratio: img.ratio, molecule: m, layout: { width: img.width, height: img.height } }, "molecule");
          }
          closeStudio();
        }}
        // The justification of a geometry, as a paragraph of the exam (the Studio stays open).
        onInsertText={(text) => runTool({ kind: "block", type: "text", preset: { text, style: "body" } })}
      />
    );
  },
};
