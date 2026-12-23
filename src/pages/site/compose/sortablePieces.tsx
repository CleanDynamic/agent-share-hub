/* TR-10 Part 2b: the pieces of one kind of place inside a step (the files attached to its message; what it brought back), dragged to
   another place among themselves by their grip, with a pointer, a finger or the keys. A drag never leaves the step: moving a piece to
   another step is Send with Step n. Nothing slides (no new motion): the held piece follows the pointer and the rest step aside at once.
   The tiles nested in a step keep the List's own drag, which can also take them out of it. */

import { createContext, useCallback, useContext, useRef, type ReactNode } from "react";
import { closestCenter, DndContext, type CollisionDetection, type DragEndEvent, type KeyboardCoordinateGetter } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";

import { dragWords } from "@/components/brand/dragWords";
import { PIECE_ORDER_COPY } from "@/lib/build/pieceOrder";

import { DragHandle, useDragSensors } from "./listNest";

const GripContext = createContext<((id: string) => string) | null>(null);

export interface SortablePiecesProps {
  phone: boolean;
  pieces: readonly { id: string; name: string }[];
  /** Absent: they are only drawn. */
  onDrop?: (id: string, to: number) => void;
  children: ReactNode;
}

export function SortablePieces({ phone, pieces, onDrop, children }: SortablePiecesProps) {
  const ids = pieces.map((piece) => piece.id);
  /* From the keys, one press is one place, counted rather than measured: pieces differ in height and the page scrolls under a held one. */
  const keyed = useRef<number | null>(null);
  const order = useRef(ids);
  order.current = ids;
  const byKeys = useCallback<KeyboardCoordinateGetter>((event, { active, currentCoordinates, context }) => {
    const by = event.code === "ArrowDown" ? 1 : event.code === "ArrowUp" ? -1 : 0;
    if (!by) return undefined;
    event.preventDefault();
    const from = keyed.current ?? order.current.indexOf(String(active));
    const to = Math.max(0, Math.min(order.current.length - 1, from + by));
    keyed.current = to;
    const rect = context.droppableRects.get(order.current[to]);
    return rect ? { x: currentCoordinates.x, y: rect.top } : currentCoordinates;
  }, []);
  const over = useCallback<CollisionDetection>((args) => (keyed.current === null ? closestCenter(args) : [{ id: order.current[keyed.current] }]), []);
  const sensors = useDragSensors(phone, byKeys);
  if (!onDrop || pieces.length < 2) return <>{children}</>;
  const nameOf = (id: string | number) => pieces.find((piece) => piece.id === id)?.name ?? "";
  const letGo = () => void (keyed.current = null);
  const end = ({ active, over }: DragEndEvent) => {
    letGo();
    if (over && over.id !== active.id) onDrop(String(active.id), ids.indexOf(String(over.id)));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={over} onDragStart={letGo} onDragEnd={end} onDragCancel={letGo} accessibility={dragWords("piece", ids, nameOf)}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <GripContext.Provider value={nameOf}>{children}</GripContext.Provider>
      </SortableContext>
    </DndContext>
  );
}

function Moving({ id, name, phone, children }: { id: string; name: string; phone: boolean; children: (grip: ReactNode) => ReactNode }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, isDragging } = useSortable({ id, transition: null });
  const grip = <DragHandle phone={phone} testId="piece-grip" label={PIECE_ORDER_COPY.grip(name)} nest={{ on: true, held: isDragging, handle: { attributes, listeners, setActivator: setActivatorNodeRef } }} />;
  return (
    <div ref={setNodeRef} data-testid="sortable-piece" style={{ minWidth: 0, position: "relative", ...(transform ? { transform: `translate3d(0, ${Math.round(transform.y)}px, 0)` } : null), ...(isDragging ? { zIndex: 1 } : null) }}>
      {children(grip)}
    </div>
  );
}

/** One piece with its grip, or, where nothing can be dragged, with `slot`: the same width, so every tile keeps its edges. */
export function SortablePiece({ id, phone, slot, children }: { id: string; phone: boolean; slot: ReactNode; children: (grip: ReactNode) => ReactNode }) {
  const nameOf = useContext(GripContext);
  if (!nameOf) return <>{children(slot)}</>;
  return (
    <Moving id={id} name={nameOf(id)} phone={phone}>
      {children}
    </Moving>
  );
}
