import "./style.css";
import { Game } from "./game/game";

const canvas = document.getElementById("game");
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Canvas not found");
}

new Game(canvas);
