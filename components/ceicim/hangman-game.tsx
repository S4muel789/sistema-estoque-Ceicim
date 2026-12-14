"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Clock3, Maximize2, Medal, Minimize2, Pencil, Plus, Save, Settings2, Trash2, Trophy, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";

type User = { id: number; name: string; username: string; role: "administrador" | "operador" };
type Question = { id: number; clue: string; answer: string; active: boolean; createdAt: number; updatedAt: number };
type Score = { id: number; playerName: string; correctAnswers: number; totalQuestions: number; durationMs: number; createdAt: number };
type GameData = { questions: Question[]; ranking: Score[]; canManage: boolean };
type ApiResult = GameData & { error?: string; message?: string; scoreId?: number };
type Phase = "intro" | "idle" | "playing" | "between" | "finished";
type Difficulty = "easy" | "medium" | "hard";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const astronautParts = 6;
const questionsPerGame = 10;
const lastDeckStorageKey = "ceicim-hangman-last-deck";
const difficultySettings = {
  easy: { label: "Fácil", age: "8 a 10 anos", maxMistakes: 8, revealFirstLetter: true, description: "Primeira letra revelada" },
  medium: { label: "Médio", age: "11 a 13 anos", maxMistakes: 6, revealFirstLetter: false, description: "Desafio equilibrado" },
  hard: { label: "Difícil", age: "14 anos ou mais", maxMistakes: 5, revealFirstLetter: false, description: "Menos chances de errar" },
} satisfies Record<Difficulty, { label: string; age: string; maxMistakes: number; revealFirstLetter: boolean; description: string }>;

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleUpperCase("pt-BR");
}

function firstPlayableLetter(answer: string) {
  return [...normalize(answer)].find((character) => alphabet.includes(character)) ?? "";
}

function formatTime(duration: number) {
  const seconds = Math.floor(duration / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}.${Math.floor((duration % 1000) / 100)}`;
}

function shuffle<T>(items: T[]) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(Math.random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function createGameDeck(questions: Question[]) {
  const deck = shuffle(questions).slice(0, questionsPerGame);
  const previousOrder = window.localStorage.getItem(lastDeckStorageKey);
  const currentOrder = deck.map((question) => question.id).join(",");

  // Se o sorteio repetir exatamente a partida anterior, gira a sequência.
  if (deck.length > 1 && currentOrder === previousOrder) {
    deck.push(deck.shift()!);
  }

  window.localStorage.setItem(lastDeckStorageKey, deck.map((question) => question.id).join(","));
  return deck;
}

async function api(payload?: Record<string, unknown>) {
  const response = await fetch("/api/hangman", payload ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  } : { cache: "no-store" });
  const result = await response.json() as ApiResult;
  if (response.status === 401) window.location.replace("/");
  if (!response.ok) throw new Error(result.error || "Não foi possível concluir a operação.");
  return result;
}

function Astronaut({ mistakes, maxMistakes }: { mistakes: number; maxMistakes: number }) {
  const visibleParts = mistakes === 0 ? 0 : Math.min(astronautParts, Math.ceil((mistakes / maxMistakes) * astronautParts));
  return (
    <svg className="astronaut-drawing" viewBox="0 0 240 260" role="img" aria-label={`Astronauta com ${mistakes} de ${maxMistakes} erros`}>
      <g className="chalk-stars"><path d="M25 35h18M34 26v18M196 42h14M203 35v14M28 205h13M34 199v13M202 190h16M210 182v16" /></g>
      <ellipse className="chalk-dim" cx="120" cy="242" rx="82" ry="10" />
      {visibleParts >= 1 && <g><circle cx="120" cy="56" r="36" /><path className="chalk-gold" d="M94 50q26-19 52 0v22H94zM102 55l13-5" /></g>}
      {visibleParts >= 2 && <g><rect x="88" y="92" width="64" height="78" rx="13" /><rect className="chalk-gold" x="104" y="112" width="32" height="23" rx="4" /><path d="M92 150h56" /></g>}
      {visibleParts >= 3 && <path d="M89 103l-24 16-18 35 13 8 29-35" />}
      {visibleParts >= 4 && <path d="M151 103l24 15 17-27 12 8-21 43-31-16" />}
      {visibleParts >= 5 && <path d="M101 170l-8 45-20 8v13h39l10-65" />}
      {visibleParts >= 6 && <path d="M132 170l9 66h39v-13l-21-8-7-45" />}
    </svg>
  );
}

function Podium({ ranking, embedded = false }: { ranking: Score[]; embedded?: boolean }) {
  const order = ranking.length > 1 ? [ranking[1], ranking[0], ranking[2]] : [undefined, ranking[0], undefined];
  return (
    <section className={`hangman-ranking${embedded ? " podium-embedded" : ""}`} aria-label="Pódio do CEICIM">
      <div className="hangman-section-title"><Trophy /><div><span>Melhores exploradores</span><h2 id="podium-title">Pódio do CEICIM</h2></div></div>
      {ranking.length ? <div className="podium">
        {order.map((score, index) => {
          const place = [2, 1, 3][index];
          return <div className={`podium-place place-${place}`} key={score?.id ?? `empty-${place}`}>
            <div className="podium-person"><Medal /><strong>{score?.playerName ?? "—"}</strong>{score && <small>{score.correctAnswers}/{score.totalQuestions} acertos · {formatTime(score.durationMs)}</small>}</div>
            <div className="podium-block">{place}º</div>
          </div>;
        })}
      </div> : <p className="ranking-empty">O pódio aparecerá depois da primeira partida.</p>}
      <p className="ranking-rule">Mais acertos ficam na frente. Em caso de empate, vence quem terminou em menos tempo.</p>
    </section>
  );
}

export default function HangmanGame({ user }: { user: User }) {
  const [data, setData] = useState<GameData>({ questions: [], ranking: [], canManage: user.role === "administrador" });
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<Phase>("intro");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [playerName, setPlayerName] = useState("");
  const [deck, setDeck] = useState<Question[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [chosen, setChosen] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [duration, setDuration] = useState(0);
  const [roundWon, setRoundWon] = useState(false);
  const [currentScoreId, setCurrentScoreId] = useState<number | null>(null);
  const [resultReady, setResultReady] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [busy, setBusy] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const boardRef = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    try { setData(await api()); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Falha ao carregar o jogo."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const request = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(request);
  }, [load]);
  useEffect(() => {
    if (phase !== "playing" && phase !== "between") return;
    const timer = window.setInterval(() => setDuration(Date.now() - startedAt), 100);
    return () => window.clearInterval(timer);
  }, [phase, startedAt]);
  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === boardRef.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  const activeQuestions = useMemo(() => data.questions.filter((question) => question.active), [data.questions]);
  const current = deck[roundIndex];
  const normalizedAnswer = current ? normalize(current.answer) : "";
  const settings = difficultySettings[difficulty];
  const podiumPlace = currentScoreId === null ? -1 : data.ranking.findIndex((score) => score.id === currentScoreId);
  const isOnPodium = podiumPlace >= 0;
  function startGame(event: FormEvent) {
    event.preventDefault();
    const name = playerName.trim().replace(/\s+/g, " ");
    if (name.length < 2) { toast.error("Informe um nome ou apelido com pelo menos 2 caracteres."); return; }
    if (!activeQuestions.length) { toast.error("Não há perguntas ativas. Peça ao administrador para cadastrar uma pergunta."); return; }
    const gameDeck = createGameDeck(activeQuestions);
    const initialLetter = settings.revealFirstLetter && gameDeck[0] ? firstPlayableLetter(gameDeck[0].answer) : "";
    setPlayerName(name);
    setDeck(gameDeck);
    setRoundIndex(0); setChosen(initialLetter ? [initialLetter] : []); setMistakes(0); setCorrect(0); setIncorrect(0); setRoundWon(false); setCurrentScoreId(null); setResultReady(false);
    const now = Date.now(); setStartedAt(now); setDuration(0); setPhase("playing");
  }

  function chooseLetter(letter: string) {
    if (phase !== "playing" || chosen.includes(letter) || !current) return;
    const nextChosen = [...chosen, letter];
    const hit = normalizedAnswer.includes(letter);
    const nextMistakes = hit ? mistakes : mistakes + 1;
    const won = [...normalizedAnswer].every((char) => char === " " || char === "-" || nextChosen.includes(char));
    setChosen(nextChosen); setMistakes(nextMistakes);
    if (won || nextMistakes >= settings.maxMistakes) {
      setRoundWon(won);
      if (won) setCorrect((value) => value + 1);
      else setIncorrect((value) => value + 1);
      setPhase("between");
    }
  }

  const nextRound = useCallback(async () => {
    if (roundIndex + 1 < deck.length) {
      const nextQuestion = deck[roundIndex + 1];
      const initialLetter = settings.revealFirstLetter && nextQuestion ? firstPlayableLetter(nextQuestion.answer) : "";
      setRoundIndex((value) => value + 1); setChosen(initialLetter ? [initialLetter] : []); setMistakes(0); setRoundWon(false); setPhase("playing");
      return;
    }
    const finalDuration = Date.now() - startedAt;
    const finalCorrect = correct;
    setDuration(finalDuration); setPhase("finished");
    try {
      const result = await api({ action: "save_score", playerName, correctAnswers: finalCorrect, totalQuestions: deck.length, durationMs: finalDuration });
      setData((value) => ({ ...value, ranking: result.ranking ?? value.ranking }));
      setCurrentScoreId(result.scoreId ?? null);
      setResultReady(true);
    } catch (error) { setResultReady(true); toast.error(error instanceof Error ? error.message : "Não foi possível salvar o resultado."); }
  }, [correct, deck, playerName, roundIndex, settings.revealFirstLetter, startedAt]);

  useEffect(() => {
    if (phase !== "between") return;
    const timer = window.setTimeout(() => void nextRound(), 4000);
    return () => window.clearTimeout(timer);
  }, [nextRound, phase]);

  useEffect(() => {
    if (phase !== "finished" || !resultReady) return;
    const timer = window.setTimeout(resetGame, 10000);
    return () => window.clearTimeout(timer);
  }, [phase, resultReady]);

  function resetGame() {
    setPhase("idle"); setPlayerName(""); setDeck([]); setRoundIndex(0); setChosen([]); setMistakes(0); setCorrect(0); setIncorrect(0); setDuration(0); setRoundWon(false); setCurrentScoreId(null); setResultReady(false);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await boardRef.current?.requestFullscreen();
    } catch {
      toast.error("Este aparelho não permitiu abrir a tela inteira.");
    }
  }

  async function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await api({ action: editing ? "update_question" : "create_question", id: editing?.id, clue: form.get("clue"), answer: form.get("answer"), active: editing?.active ?? true });
      toast.success(result.message); setEditing(null); await load();
      (event.target as HTMLFormElement).reset();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar."); }
    finally { setBusy(false); }
  }

  async function updateQuestion(question: Question, changes: Partial<Question>) {
    setBusy(true);
    try { const result = await api({ action: "update_question", ...question, ...changes }); toast.success(result.message); await load(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível atualizar."); }
    finally { setBusy(false); }
  }

  async function deleteQuestion(question: Question) {
    if (!window.confirm(`Excluir a pergunta “${question.clue}”?`)) return;
    setBusy(true);
    try { const result = await api({ action: "delete_question", id: question.id }); toast.success(result.message); if (editing?.id === question.id) setEditing(null); await load(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível excluir."); }
    finally { setBusy(false); }
  }

  return (
    <main className="hangman-page">
      <Toaster richColors position="top-center" />
      <nav className="hangman-topbar"><a href="/dashboard"><ArrowLeft />Voltar ao painel</a><span>CEICIM · Experiência educativa</span>{data.canManage ? <Button variant="outline" onClick={() => setManagerOpen((value) => !value)}><Settings2 />{managerOpen ? "Fechar perguntas" : "Gerenciar perguntas"}</Button> : <span />}</nav>

      {managerOpen && data.canManage && <section className="question-manager">
        <div className="manager-heading"><div><span>Área do administrador</span><h2>Perguntas da Missão CEICIM</h2><p>Crie, edite, ative ou desative perguntas sem alterar o código do sistema.</p></div><strong>{activeQuestions.length} ativas</strong></div>
        <form className="question-form" onSubmit={saveQuestion} key={editing?.id ?? "new"}>
          <label><span>Pergunta ou dica</span><Textarea name="clue" defaultValue={editing?.clue ?? ""} placeholder="Ex.: Qual planeta é conhecido como Planeta Vermelho?" required minLength={5} maxLength={180} /></label>
          <label><span>Resposta</span><Input name="answer" defaultValue={editing?.answer ?? ""} placeholder="Ex.: MARTE" required minLength={2} maxLength={60} /></label>
          <div><Button type="submit" disabled={busy}>{editing ? <Save /> : <Plus />}{editing ? "Salvar alteração" : "Criar pergunta"}</Button>{editing && <Button type="button" variant="outline" onClick={() => setEditing(null)}><X />Cancelar</Button>}</div>
        </form>
        <div className="question-list">{data.questions.map((question) => <article key={question.id} className={!question.active ? "question-disabled" : ""}><div><strong>{question.clue}</strong><span>Resposta: {question.answer}</span></div><div><Button size="sm" variant="outline" disabled={busy} onClick={() => void updateQuestion(question, { active: !question.active })}>{question.active ? "Desativar" : "Ativar"}</Button><Button size="icon-sm" variant="ghost" aria-label="Editar pergunta" onClick={() => setEditing(question)}><Pencil /></Button><Button size="icon-sm" variant="ghost" aria-label="Excluir pergunta" disabled={busy} onClick={() => void deleteQuestion(question)}><Trash2 /></Button></div></article>)}</div>
      </section>}

      <section className="blackboard" ref={boardRef}>
        {phase === "intro" ? <div className="mission-intro" aria-label="Abertura da Missão CEICIM"><div className="intro-stars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div><div className="intro-astronaut"><Astronaut mistakes={astronautParts} maxMistakes={astronautParts} /></div><div className="intro-copy"><span>EXPERIÊNCIA EDUCATIVA</span><h1>Missão CEICIM</h1><p>Prepare-se para salvar o astronauta!</p><Button type="button" onClick={() => setPhase("idle")}>Começar a missão</Button></div></div> : <><header className="board-header"><div><span>JOGO EDUCATIVO</span><h1>Missão CEICIM</h1><p>Descubra as palavras antes que o astronauta fique completo.</p></div><div className="board-controls"><div className="game-clock"><Clock3 /><span>Tempo</span><strong>{formatTime(duration)}</strong></div><button className="fullscreen-button" type="button" onClick={() => void toggleFullscreen()} aria-label={fullscreen ? "Sair da tela inteira" : "Abrir em tela inteira"} title={fullscreen ? "Sair da tela inteira" : "Abrir em tela inteira"}>{fullscreen ? <Minimize2 /> : <Maximize2 />}<span>{fullscreen ? "Sair" : "Tela inteira"}</span></button></div></header>

        {loading ? <div className="game-message">Carregando missão...</div> : phase === "idle" ? <form className="player-start" onSubmit={startGame}><label><span>Nome ou apelido do jogador</span><Input value={playerName} onChange={(event) => setPlayerName(event.target.value)} maxLength={24} placeholder="Digite seu nome" autoFocus /></label><fieldset className="difficulty-picker"><legend>Escolha o nível pela idade</legend><div>{(Object.entries(difficultySettings) as [Difficulty, typeof difficultySettings[Difficulty]][]).map(([key, option]) => <button type="button" className={difficulty === key ? "selected" : ""} aria-pressed={difficulty === key} onClick={() => setDifficulty(key)} key={key}><strong>{option.label}</strong><span>{option.age}</span><small>{option.description}</small></button>)}</div></fieldset><Button type="submit">Começar missão</Button><small>{Math.min(activeQuestions.length, questionsPerGame)} perguntas por partida · ordem embaralhada</small></form> : phase === "finished" ? <div className="final-card">{resultReady && isOnPodium && <div className="podium-celebration" aria-hidden="true">{Array.from({ length: 24 }, (_, index) => <i key={index}>{index % 4 === 0 ? "★" : ""}</i>)}</div>}<Trophy /><span>Missão concluída!</span><h2>{playerName}, você acertou {correct} de {deck.length}</h2><div className="final-results"><strong>{correct} certas</strong><strong>{incorrect} erradas</strong><strong>{formatTime(duration)}</strong></div>{resultReady ? <><p className={`podium-result ${isOnPodium ? "qualified" : "not-qualified"}`}>{isOnPodium ? `Parabéns! Você ficou em ${podiumPlace + 1}º lugar no pódio!` : "Infelizmente, você não ficou no pódio."}</p><Podium ranking={data.ranking} embedded /><small className="automatic-return">Voltando ao início automaticamente em 10 segundos...</small></> : <p>Calculando sua colocação...</p>}</div> : current && <>
          <div className="round-progress"><span>{playerName}</span><strong>Pergunta {roundIndex + 1} de {deck.length}</strong><span className="answer-totals"><b>{correct} certas</b><b>{incorrect} erradas</b></span></div>
          <div className="question-progress" role="progressbar" aria-label={`Pergunta ${roundIndex + 1} de ${deck.length}`} aria-valuemin={1} aria-valuemax={deck.length} aria-valuenow={roundIndex + 1}><span style={{ width: `${((roundIndex + 1) / deck.length) * 100}%` }} /></div>
          <div className="game-grid"><section className="word-area"><span className={`difficulty-badge ${difficulty}`}>{settings.label} · {settings.age}</span><h2>{current.clue}</h2><div className="secret-word" aria-label="Palavra secreta">{[...current.answer].map((char, index) => { const normalized = normalize(char); const visible = char === " " || char === "-" || chosen.includes(normalized) || phase === "between"; return <span className={char === " " ? "word-space" : "word-letter"} key={`${char}-${index}`}>{visible ? char : ""}</span>; })}</div><p className={`round-status ${phase === "between" ? roundWon ? "won" : "lost" : ""}`}>{phase === "between" ? roundWon ? "Resposta certa! Excelente trabalho. Próxima pergunta em instantes..." : `Pergunta errada! Você abandonou o astronauta no espaço. A resposta era ${current.answer}. Próxima pergunta em instantes...` : mistakes ? `Atenção: ${mistakes} ${mistakes === 1 ? "erro" : "erros"}.` : settings.revealFirstLetter ? "A primeira letra já foi revelada para ajudar." : "Escolha uma letra para começar."}</p></section><aside className="astronaut-area"><Astronaut mistakes={mistakes} maxMistakes={settings.maxMistakes} /><strong>{mistakes} de {settings.maxMistakes} erros</strong></aside></div>
          <div className="space-keyboard">{alphabet.map((letter) => { const used = chosen.includes(letter); const hit = used && normalizedAnswer.includes(letter); return <button key={letter} disabled={used || phase === "between"} className={used ? hit ? "key-hit" : "key-miss" : ""} onClick={() => chooseLetter(letter)}>{letter}</button>; })}</div>
          {phase === "between" && <div className="next-round"><Button onClick={() => void nextRound()}>{roundIndex + 1 === deck.length ? "Finalizar agora" : "Próxima pergunta agora"}</Button></div>}
        </>}</>}
      </section>
      {phase !== "intro" && phase !== "finished" && <Podium ranking={data.ranking} />}
    </main>
  );
}
