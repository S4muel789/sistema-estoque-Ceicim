CREATE TABLE "hangman_questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"clue" text NOT NULL,
	"answer" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hangman_scores" (
	"id" serial PRIMARY KEY NOT NULL,
	"player_name" text NOT NULL,
	"correct_answers" integer NOT NULL,
	"total_questions" integer NOT NULL,
	"duration_ms" integer NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_hangman_questions_active" ON "hangman_questions" USING btree ("active");--> statement-breakpoint
CREATE INDEX "idx_hangman_scores_ranking" ON "hangman_scores" USING btree ("correct_answers","duration_ms");--> statement-breakpoint
CREATE INDEX "idx_hangman_scores_created_at" ON "hangman_scores" USING btree ("created_at");
--> statement-breakpoint
INSERT INTO "hangman_questions" ("clue", "answer", "active", "created_at", "updated_at") VALUES
('Em qual planeta nós vivemos?', 'TERRA', true, 1796671582367, 1796671582367),
('Qual estrela ilumina a Terra durante o dia?', 'SOL', true, 1796671582367, 1796671582367),
('Qual é o satélite natural da Terra?', 'LUA', true, 1796671582367, 1796671582367),
('Qual planeta é conhecido como Planeta Vermelho?', 'MARTE', true, 1796671582367, 1796671582367),
('Qual planeta é famoso pelos seus anéis?', 'SATURNO', true, 1796671582367, 1796671582367),
('Qual instrumento usamos para observar melhor os astros?', 'TELESCÓPIO', true, 1796671582367, 1796671582367),
('Como chamamos a pessoa que viaja ao espaço?', 'ASTRONAUTA', true, 1796671582367, 1796671582367),
('Que veículo leva astronautas ao espaço?', 'FOGUETE', true, 1796671582367, 1796671582367),
('Qual é o nome da nossa galáxia?', 'VIA LÁCTEA', true, 1796671582367, 1796671582367);
