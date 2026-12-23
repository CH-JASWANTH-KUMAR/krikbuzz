import { relations } from "drizzle-orm";
import { balls, chatMessages, innings, matches, predictions, users } from "../schema/index.js";

export const usersRelations = relations(users, ({ many }) => ({
  predictions: many(predictions),
  chatMessages: many(chatMessages),
}));

export const matchesRelations = relations(matches, ({ many }) => ({
  innings: many(innings),
  balls: many(balls),
  predictions: many(predictions),
  chatMessages: many(chatMessages),
}));

export const inningsRelations = relations(innings, ({ one }) => ({
  match: one(matches, { fields: [innings.matchId], references: [matches.id] }),
}));

export const ballsRelations = relations(balls, ({ one }) => ({
  match: one(matches, { fields: [balls.matchId], references: [matches.id] }),
}));

export const predictionsRelations = relations(predictions, ({ one }) => ({
  match: one(matches, { fields: [predictions.matchId], references: [matches.id] }),
  user: one(users, { fields: [predictions.userId], references: [users.id] }),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  match: one(matches, { fields: [chatMessages.matchId], references: [matches.id] }),
  user: one(users, { fields: [chatMessages.userId], references: [users.id] }),
}));
