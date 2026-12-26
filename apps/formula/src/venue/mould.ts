/** Builds all models of the venue, in a worker: plain data in, plain data out. */
import { Kit, type Model, type Piece } from "./kit";
import { MODELS } from "./models";

export interface Order {
  lean: boolean;
}
export interface Moulded {
  models: Record<string, { castsShadow: boolean; levels: { to: number; pieces: Piece[] }[] }>;
}
export const mouldOne = ({ levels, castsShadow = true }: Model, lean: boolean) => ({
  castsShadow,
  levels: levels.map(({ to, build }) => {
    const kit = new Kit(lean);
    build(kit);
    return { to: lean ? to * 0.6 : to, pieces: kit.pieces() };
  }),
});
export const mould = ({ lean }: Order): Moulded => ({
  models: Object.fromEntries(
    Object.entries(MODELS).map(([name, model]) => [name, mouldOne(model, lean)]),
  ),
});
