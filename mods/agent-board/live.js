import { panes, shared, spaces } from "herdr";
import { chatCards } from "./chat-cards.js";

export const liveChats = () => chatCards(panes(), spaces(), shared);
