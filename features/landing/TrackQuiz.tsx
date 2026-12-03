"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";

const QUESTIONS = [
  { q: "What excites you more?", a: ["Building and connecting networks", "Catching hackers and defending systems"] },
  { q: "Which job sounds more like you?", a: ["Network engineer or NOC technician", "SOC analyst or threat analyst"] },
  {
    q: "Which task would you rather do all day?",
    a: ["Configure routers, switches and Wi-Fi", "Investigate logs and network traffic for intruders"],
  },
];

const RESULTS = {
  ccna: {
    title: "CCNA track (Networking)",
    text: "You enjoy building how things connect. CCNA opens doors to network support, NOC technician and junior network administrator roles.",
  },
  cy: {
    title: "Cybersecurity track",
    text: "You enjoy spotting threats and protecting systems. CyberOps Associate opens doors to SOC analyst, threat analyst and incident response roles.",
  },
};

export function TrackQuiz() {
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const done = step >= QUESTIONS.length;
  const result = score >= 2 ? RESULTS.cy : RESULTS.ccna;

  // Move focus to the new question/result after each answer (not on first render)
  useEffect(() => {
    if (!started.current) return;
    body.current?.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true });
  }, [step]);

  const answer = (v: number) => {
    started.current = true;
    setScore((s) => s + v);
    setStep((i) => i + 1);
  };

  const restart = () => {
    started.current = true;
    setScore(0);
    setStep(0);
  };

  return (
    <section className={cx("band")} id="finder" style={{ paddingBottom: 0 }}>
      <div className={cx("wrap", "finder")} data-reveal>
        <div>
          <Eyebrow>Career quiz</Eyebrow>
          <h2>
            Which track <span>fits you best?</span>
          </h2>
          <p className={cx("lead")}>
            {"Answer three quick questions to see whether networking or cybersecurity suits your interests. The program covers both tracks, so this simply shows where you're likely to shine."}
          </p>
        </div>
        <div className={cx("quiz")} aria-live="polite">
          <div className={cx("qtop")}>
            <span>{done ? "Your result" : `Question ${step + 1} of ${QUESTIONS.length}`}</span>
            <span>~30 seconds</span>
          </div>
          <div className={cx("qbar")}>
            <i style={{ width: `${(Math.min(step, QUESTIONS.length) / QUESTIONS.length) * 100}%` }} />
          </div>
          <div ref={body}>
            {!done ? (
              <>
                <h3>{QUESTIONS[step].q}</h3>
                <div className={cx("opts")}>
                  {QUESTIONS[step].a.map((text, j) => (
                    <button key={text} className={cx("opt")} type="button" onClick={() => answer(j)}>
                      <span className={cx("k")}>{"AB"[j]}</span>
                      {text}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className={cx("result")}>
                <span className={cx("badge")}>Best fit</span>
                <h3>{result.title}</h3>
                <p>{result.text}</p>
                <div className={cx("acts")}>
                  <a className={cx("btn", "primary")} href="#tracks">
                    See the track
                  </a>
                  <Link className={cx("btn", "ghost")} href="/register">
                    Register
                  </Link>
                </div>
                <button className={cx("again")} type="button" onClick={restart}>
                  Retake quiz
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
