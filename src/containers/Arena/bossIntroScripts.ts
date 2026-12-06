import { BOSSES, bossCardURL } from './bosses';
import type { BossExpression } from './soloCatalystDrops';

export const BOSS_EXPRESSION_BACKDROPS: Record<string, string> = {
  'a2-key-schools': '#5ed6af',
  'c1-advanced': '#317d77',
  'gmat-quant': '#e1c087',
  'gmat-verbal': '#802150',
  'hanja-kta-6': '#51667c',
  'ielts-academic': '#1955db',
  'khist-cert-advanced': '#339fef',
  'khist-cert-basic': '#4cbf61',
  'kmc-prelim-m1': '#db1729',
  lsat: '#037b47',
  'lt-eng-e6': '#1cb7d8',
  'lt-math-e6': '#ad6937',
  'naesin-h1-eng': '#f270a5',
  'naesin-h1-intsci': '#aada1d',
  'naesin-h1-intsoc': '#8a941e',
  'naesin-h1-kor': '#ad2f21',
  'naesin-h1-math': '#194693',
  'sat-math': '#ae78d7',
  'sat-rw': '#701624',
  'ssat-elementary-3': '#f0ae2e',
  'ssat-elementary-4': '#43a597',
  'ssat-middle': '#4672b0',
  'ssat-upper': '#7c538b',
  'suneung-eng': '#8879b9',
  'suneung-khist': '#fa5d30',
  'suneung-kor': '#e9ac0f',
  'suneung-math': '#10a5a1',
  'suneung28-intsci': '#d1347b',
  'suneung28-intsoc': '#f2620a',
  'toefl-ibt': '#ea6c0c',
  'toefl-junior': '#bcbec1',
  'toeic-lr': '#1e5b6d',
  'tosel-ba': '#f3d310'
};

export const PILOT_EXPRESSION_BOSSES = new Set<string>(
  Object.keys(BOSS_EXPRESSION_BACKDROPS)
);

export function hasPilotExpressions(examKey: string): boolean {
  return PILOT_EXPRESSION_BOSSES.has(examKey);
}

export function bossSpriteBackdrop(
  examKey: string,
  fallbackColor: string
): string {
  return BOSS_EXPRESSION_BACKDROPS[examKey] || fallbackColor;
}

export function bossExpressionURL(
  examKey: string,
  expression: BossExpression
): string {
  if (PILOT_EXPRESSION_BOSSES.has(examKey)) {
    return `/img/arena/boss-expressions/${examKey}-${expression}.webp`;
  }
  return bossCardURL(examKey);
}

export interface BossIntroBeat {
  id: 'intro' | 'trap' | 'stakes' | 'ready';
  kicker: string;
  expression: BossExpression;
  line: string;
}

export interface BossIntroScript {
  splashRole: string;
  tagline: string;
  beats: [BossIntroBeat, BossIntroBeat, BossIntroBeat, BossIntroBeat];
  victoryLine: string;
  defeatLine: string;
}

const TAILORED_SCRIPTS: Record<string, BossIntroScript> = {
  'sat-math': {
    splashRole: 'EXAM INSPECTOR',
    tagline: 'Graphing calculator charged. Sleep optional.',
    beats: [
      {
        id: 'intro',
        kicker: 'CHALLENGER APPROACHES',
        expression: 'confident',
        line: "3 AM, third energy drink, fresh set of SAT Math traps. I'm The Math Tutor — let's see if your algebra holds up under the clock."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: "Don't solve for x and celebrate too early! Half my traps ask for 2x + 3, a percent change, or a unit conversion at the final line."
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Clear the win line under real timing and you claim the boss chest. Take me down strictly Solo to unlock rare Satchel catalyst rolls!'
      },
      {
        id: 'ready',
        kicker: 'PENCILS UP',
        expression: 'respect',
        line: "Alright — show me clean setups, check what the question actually asks, and don't freeze on the student-produced grids. Ready?"
      }
    ],
    victoryLine:
      'Whoa—clean algebra, zero sign errors! Even my graphing calculator respects that run.',
    defeatLine:
      'Oof, one sneaky twist got you! Re-read what the final line asked and come back sharper.'
  },
  'suneung-eng': {
    splashRole: 'EXAM PROCTOR',
    tagline: 'Every second on the OMR clock is watched.',
    beats: [
      {
        id: 'intro',
        kicker: 'EXAM HALL SEALED',
        expression: 'confident',
        line: '수능 감독관입니다. Check your seat, quiet the room, and keep your eyes on the OMR sheet — Period 3 English waits for no one.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Beware the blank-inference and sentence-insertion traps! Pretty choices that echo one keyword from the passage are built to steal your Grade 1.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'The bell rings the instant you start. Listening plays once, no replays — and clearing this paper Solo puts rare Satchel catalysts on the line.'
      },
      {
        id: 'ready',
        kicker: 'BELL ABOUT TO RING',
        expression: 'respect',
        line: 'Good posture, steady pacing through the 3-point killers, and trust the logic of the whole paragraph. Ready to break the seal?'
      }
    ],
    victoryLine:
      'Impressive composure from first bell to final bubble. You earned that pass fair and square.',
    defeatLine:
      'The clock and the 3-point traps bit back today. Review your misses in Train — next sitting is yours.'
  },
  lsat: {
    splashRole: 'COURTROOM EXAMINER',
    tagline: 'Flawed assumptions will be cross-examined.',
    beats: [
      {
        id: 'intro',
        kicker: 'COURT IS IN SESSION',
        expression: 'confident',
        line: "Order! I'm The Law Professor, guardian of the Crown tier. Every word in an LSAT stimulus is sworn testimony — miss one quantifier and your case collapses."
      },
      {
        id: 'trap',
        kicker: 'OBJECTION! #1 TRAP',
        expression: 'warning',
        line: "Never confuse 'some' with 'most', or sufficient with necessary! Attractive wrong answers sneak in one unstated leap the passage never proved."
      },
      {
        id: 'stakes',
        kicker: 'CROWN-TIER STAKES',
        expression: 'intense',
        line: 'This is the highest-prestige Arena battle on Twinkle. Beat the win line Solo and you unlock our highest Solar Relic, Elite Prism, and Rare Spark odds!'
      },
      {
        id: 'ready',
        kicker: 'OPENING STATEMENT',
        expression: 'respect',
        line: 'Pin down the conclusion first, test every assumption ruthlessly, and leave zero loose ends. Ready to face the bench?'
      }
    ],
    victoryLine:
      'Case closed! Airtight logic from start to finish — the bench is genuinely impressed.',
    defeatLine:
      'Sustained! A hidden assumption slipped past your defense. Study the flaw and appeal for a rematch.'
  },
  'sat-rw': {
    splashRole: 'ADMISSIONS COUNSELOR',
    tagline: 'Precision beats vibe-reading every time.',
    beats: [
      {
        id: 'intro',
        kicker: 'PORTFOLIO REVIEW',
        expression: 'confident',
        line: "I'm The Admissions Counselor. SAT Reading & Writing is a surgical test — one short passage, one razor-sharp claim."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: "Eliminate answers that are 'true in real life' but slightly broader or stronger than the exact wording in the passage."
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Pinnacle-tier timed exam. Beat the win threshold Solo for high-tier Satchel catalyst drop odds!'
      },
      {
        id: 'ready',
        kicker: 'EYES ON THE TEXT',
        expression: 'respect',
        line: 'Read the transition word, verify every punctuation clause, and let the evidence decide. Ready to start?'
      }
    ],
    victoryLine:
      'Sharp eye for evidence — that score reads like an early-action acceptance letter.',
    defeatLine:
      'Close, but one too-broad distractor snuck in. Check the exact textual anchor and try again.'
  },
  'suneung-kor': {
    splashRole: 'PERIOD 1 EXAMINER',
    tagline: 'One misread sentence shifts the whole passage.',
    beats: [
      {
        id: 'intro',
        kicker: '제 1 교시 국어',
        expression: 'confident',
        line: '국어 선생님입니다. Non-fiction density, classical poetry, and subtle choices — Period 1 tests pure reading stamina.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Watch for swapped cause-and-effect and hidden qualifiers (반드시, 일부, ~에 한해) buried inside long choices.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Pinnacle-tier 수능 showdown. Conquer the win line Solo to roll for rare Satchel catalysts!'
      },
      {
        id: 'ready',
        kicker: 'FIRST BELL',
        expression: 'respect',
        line: 'Anchor every claim to the passage, pace your 비문학 sets, and stay calm under pressure. Ready?'
      }
    ],
    victoryLine: 'Clear structure and disciplined reading — Period 1 belongs to you.',
    defeatLine: 'A dense 비문학 twist tripped your pace. Revisit the missed choices and come back stronger.'
  },
  'suneung-math': {
    splashRole: 'STAR MATH LECTURER',
    tagline: 'Killer slots separate memorizers from thinkers.',
    beats: [
      {
        id: 'intro',
        kicker: '제 2 교시 수학',
        expression: 'confident',
        line: '수학 강사입니다. Easy 2-pointers warm you up — the real battle lives in the 4-point semi-killers and killer slots.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Check domain boundaries, integer conditions, and sign flips! One missed case split turns a solved killer into 0 points.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Pinnacle-tier exam! Clear the win line Solo for serious Solar Relic, Elite Prism, and Rare Spark chances.'
      },
      {
        id: 'ready',
        kicker: 'CHALK IN HAND',
        expression: 'respect',
        line: 'Bank the clean points fast, save time for the hard cases, and verify every boundary. Ready to dive in?'
      }
    ],
    victoryLine: 'Brilliant case analysis! Even the killer slots could not rattle you.',
    defeatLine: 'One sneaky boundary case slipped through. Drill those misses and you will crack it next time.'
  },
  'suneung-khist': {
    splashRole: 'HISTORY LECTURER',
    tagline: 'Eras, edicts, and turning points on one timeline.',
    beats: [
      {
        id: 'intro',
        kicker: '제 4 교시 한국사',
        expression: 'confident',
        line: '한국사 강사입니다. One clue from a primary source tells you the exact dynasty, king, and policy.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: "Don't mix up adjacent reforms or treaties! Spot the exact era anchor before scanning the five choices."
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Clear the win threshold under the real timer — and go Solo if you want bonus Satchel catalyst rolls.'
      },
      {
        id: 'ready',
        kicker: 'TIMELINE READY',
        expression: 'respect',
        line: 'Read the source clues carefully, lock the era, and sweep the board. Ready to begin?'
      }
    ],
    victoryLine: 'Spot-on historical instincts! Your timeline held together cleanly.',
    defeatLine: 'Two eras got crossed on the timeline. Check the primary-source clues and run it back!'
  },
  'khist-cert-advanced': {
    splashRole: 'HISTORY PROFESSOR',
    tagline: 'Primary sources reveal everything to sharp eyes.',
    beats: [
      {
        id: 'intro',
        kicker: '한국사능력검정 심화',
        expression: 'confident',
        line: '사학 교수입니다. Advanced Korean History tests real source reading, cultural artifacts, and exact chronology.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Watch chronological-order questions: two events just a decade apart can flip the entire sequence.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Reach the win line in timed mode to open the boss chest — Solo runs roll for rare Satchel catalysts too.'
      },
      {
        id: 'ready',
        kicker: 'ARCHIVES OPEN',
        expression: 'respect',
        line: 'Spot the keyword in each artifact or decree and move decisively. Ready?'
      }
    ],
    victoryLine: 'Worthy of a 1급 certificate — outstanding command of the sources.',
    defeatLine: 'A chronology trap caught you off guard. Review the era clues and challenge again.'
  },
  'khist-cert-basic': {
    splashRole: 'SOCIAL STUDIES TEACHER',
    tagline: 'Every artifact tells a clear story.',
    beats: [
      {
        id: 'intro',
        kicker: '한국사능력검정 기본',
        expression: 'confident',
        line: '사회 선생님입니다. Let’s walk through Korea’s big turning points, heroes, and heritage together — on the clock!'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Read the map and photo captions closely — the biggest hint is often sitting right inside the picture.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Hit the win target for boss loot, and try going Solo for a shot at rare Satchel catalysts.'
      },
      {
        id: 'ready',
        kicker: 'LET’S BEGIN',
        expression: 'respect',
        line: 'Take a steady breath, look for the era clue first, and enjoy the battle. Ready?'
      }
    ],
    victoryLine: 'Fantastic work! You nailed the key milestones cleanly.',
    defeatLine: 'Almost there! Review the photos and era clues in Train and you will clear it.'
  },
  'suneung28-intsoc': {
    splashRole: 'SOCIAL STUDIES LECTURER',
    tagline: 'Data tables, ethics, and systems thinking.',
    beats: [
      {
        id: 'intro',
        kicker: '통합사회 2028',
        expression: 'confident',
        line: '사탐 강사입니다. 2028 Integrated Social Studies blends economics, geography, ethics, and live data interpretation.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Always check whether a chart shows absolute counts or percentages — that single switch catches half the room!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Beat the win line in timed battle mode — Solo victories roll bonus Satchel catalyst drops.'
      },
      {
        id: 'ready',
        kicker: 'DATA READY',
        expression: 'respect',
        line: 'Read the axes, separate facts from assumptions, and show me sharp judgment. Ready?'
      }
    ],
    victoryLine: 'Clean data reading and crisp reasoning — well earned win!',
    defeatLine: 'A sneaky chart unit or thinker distinction got past you. Review and come right back.'
  },
  'suneung28-intsci': {
    splashRole: 'SCIENCE STAR LECTURER',
    tagline: 'Variables, models, and clean experiments.',
    beats: [
      {
        id: 'intro',
        kicker: '통합과학 2028',
        expression: 'confident',
        line: '과탐 강사입니다. Physics, chemistry, biology, and Earth systems all collide on this paper.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Check which variable was held constant in the experiment before picking a ㄱ·ㄴ·ㄷ combination!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Reach the win line under real timing, and run Solo to unlock rare Satchel catalyst rolls.'
      },
      {
        id: 'ready',
        kicker: 'LAB BENCH READY',
        expression: 'respect',
        line: 'Trust the units, track conservation laws, and read every graph axis carefully. Ready?'
      }
    ],
    victoryLine: 'Hypothesis confirmed! Your experimental reasoning was rock solid.',
    defeatLine: 'A variable flip snuck into the data table. Inspect the misses and retest!'
  },
  'kmc-prelim-m1': {
    splashRole: 'OLYMPIAD COACH',
    tagline: 'No formulas on autopilot — pure insight only.',
    beats: [
      {
        id: 'intro',
        kicker: 'MATH OLYMPIAD',
        expression: 'confident',
        line: '경시 코치입니다. KMC rewards clever invariants, clean counting, and spotting symmetry nobody else saw.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Double-counting and missed edge cases! Test small n = 1, 2, 3 before trusting any pattern.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Pinnacle-tier competition math! Clear the win line Solo for rare Solar Relic, Elite Prism, and Rare Spark rolls.'
      },
      {
        id: 'ready',
        kicker: 'THINK DEEP',
        expression: 'respect',
        line: 'If a problem looks ugly, step back and find the cleaner angle. Ready to compete?'
      }
    ],
    victoryLine: 'Olympiad-grade insight! That solution mindset will take you far.',
    defeatLine: 'Tough set — even medalists stumble on edge cases. Study the trick and return stronger.'
  },
  'c1-advanced': {
    splashRole: 'CAMBRIDGE EXAMINER',
    tagline: 'Nuance, collocation, and exact transformation.',
    beats: [
      {
        id: 'intro',
        kicker: 'C1 ADVANCED',
        expression: 'confident',
        line: "I'm The Advanced English Examiner. C1 Advanced tests precision — subtle tone, exact idioms, and tight phrasing."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'In key-word transformations, never alter the given key word, keep 3–6 words, and avoid contractions!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Prestige-tier exam with real section clocks. Passing Solo unlocks rare Satchel catalyst drops!'
      },
      {
        id: 'ready',
        kicker: 'PAPER UNSEALED',
        expression: 'respect',
        line: 'Listen for speaker attitude, watch subtle distractors, and write with clarity. Ready?'
      }
    ],
    victoryLine: 'Eloquent and exact — genuine C1 command under exam conditions.',
    defeatLine: 'A subtle collocation or word-count rule caught you. Review the notes and sit again.'
  },
  'ielts-academic': {
    splashRole: 'ACADEMIC EXAMINER',
    tagline: 'False vs. Not Given — never guess between them.',
    beats: [
      {
        id: 'intro',
        kicker: 'IELTS ACADEMIC',
        expression: 'confident',
        line: "I'm The IELTS Examiner. Academic reading, sharp listening, and clear structured writing all under real clocks."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: "Never confuse FALSE with NOT GIVEN! FALSE directly contradicts the text; NOT GIVEN simply isn't stated."
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Prestige-tier timed battle — pass strictly Solo to unlock rare Satchel catalyst rolls!'
      },
      {
        id: 'ready',
        kicker: 'BAND 7+ IN SIGHT',
        expression: 'respect',
        line: 'Skim for structure first, check word limits strictly, and keep your arguments crisp. Ready?'
      }
    ],
    victoryLine: 'Clear, precise, and well-paced — a strong academic performance.',
    defeatLine: 'A sneaky Not Given or paraphrase trap slipped by. Review the explanations and retry!'
  },
  'toefl-ibt': {
    splashRole: 'ACADEMY DIRECTOR',
    tagline: 'Real pacing across every academic task.',
    beats: [
      {
        id: 'intro',
        kicker: 'TOEFL iBT',
        expression: 'confident',
        line: "I'm The Language Academy Director. This paper mirrors academic university English — tight pacing and zero wasted seconds."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'On detail and inference items, watch out for choices that remix real words from the passage into a false claim.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Prestige-tier Arena exam. Beat the win line Solo for rare Satchel catalyst drop chances!'
      },
      {
        id: 'ready',
        kicker: 'HEADSET CHECK',
        expression: 'respect',
        line: 'Keep notes brief, lock onto the main purpose of each lecture, and stay steady. Ready?'
      }
    ],
    victoryLine: 'University-ready focus! You handled every section with composure.',
    defeatLine: 'Pacing and paraphrased traps bit hard this round. Train those misses and come back.'
  },
  'gmat-quant': {
    splashRole: 'BUSINESS PROFESSOR',
    tagline: 'Sufficiency beats brute-force arithmetic.',
    beats: [
      {
        id: 'intro',
        kicker: 'GMAT QUANT',
        expression: 'confident',
        line: "I'm The Business Professor. GMAT Quant rewards fast strategic thinking — not grinding ten lines of arithmetic."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Test negatives, zero, and fractions! Assuming x must be a positive integer is the #1 GMAT trap.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Pinnacle-tier executive challenge! Win Solo to roll high-tier Solar Relic, Elite Prism, and Rare Spark odds.'
      },
      {
        id: 'ready',
        kicker: 'TIME IS CAPITAL',
        expression: 'respect',
        line: 'Estimate smartly, eliminate impossible magnitudes, and protect your clock. Ready?'
      }
    ],
    victoryLine: 'Executive-level precision! Zero wasted calculation, maximum return.',
    defeatLine: 'An edge-case number (zero, negative, or fraction) blindsided your model. Rematch awaits!'
  },
  'gmat-verbal': {
    splashRole: 'LOGIC PROFESSOR',
    tagline: 'Strip away fluff. Expose the core argument.',
    beats: [
      {
        id: 'intro',
        kicker: 'GMAT VERBAL',
        expression: 'confident',
        line: "I'm The Logic Professor. Every Critical Reasoning paragraph hides one fragile bridge between premise and conclusion."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: "Don't pick an answer that merely feels on-topic — ask whether it actually weakens, strengthens, or bridges the exact conclusion."
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Pinnacle-tier logic battle! Defeat me Solo for top-shelf Satchel catalyst drop odds.'
      },
      {
        id: 'ready',
        kicker: 'ARGUMENTS READY',
        expression: 'respect',
        line: 'Spot the conclusion first, test the negation on assumptions, and stay razor-sharp. Ready?'
      }
    ],
    victoryLine: 'Surgical logic! You sliced straight through every distractor.',
    defeatLine: 'An out-of-scope distractor sounded tempting. Re-trace the conclusion and come back.'
  },
  'toeic-lr': {
    splashRole: 'HR MANAGER',
    tagline: 'Two hundred items. Speed and accuracy both count.',
    beats: [
      {
        id: 'intro',
        kicker: 'TOEIC L&R',
        expression: 'confident',
        line: "I'm The HR Manager. Business emails, announcements, and rapid-fire listening — pace is everything on this test."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Sound-alike word traps in Listening and cross-document date switches in Part 7! Verify who wrote what and when.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Clear the 800+ win line under real timing, and run Solo for rare Satchel catalyst drops.'
      },
      {
        id: 'ready',
        kicker: 'CLOCK STARTED SOON',
        expression: 'respect',
        line: 'Stay ahead of the audio, keep Part 5 crisp, and save your sprint for Part 7. Ready?'
      }
    ],
    victoryLine: 'Hired on the spot! Crisp pacing and clean accuracy.',
    defeatLine: 'The Part 7 clock or a sound-alike trap slowed you down. Review and take another shot.'
  },
  'toefl-junior': {
    splashRole: 'VOCABULARY DRILL SERGEANT',
    tagline: 'Listen sharp, spot grammar fast, read clean.',
    beats: [
      {
        id: 'intro',
        kicker: 'TOEFL JUNIOR',
        expression: 'confident',
        line: "Atten-tion! I'm The Vocabulary Drill Sergeant — ready to test your listening ear, grammar instincts, and reading speed."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'In Language Form & Meaning, read the WHOLE sentence before choosing — subject and verb are often separated by a long clause!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Beat the win line in timed battle mode — go Solo to unlock rare Satchel catalyst drop rolls!'
      },
      {
        id: 'ready',
        kicker: 'FALL IN',
        expression: 'respect',
        line: 'Keep your eyes sharp on tense, connectors, and speaker intent. Ready to roll?'
      }
    ],
    victoryLine: 'Outstanding drill! Clean listening, sharp grammar, mission accomplished.',
    defeatLine: 'Dropped a few points on hidden clauses! Review your misses and report back.'
  },
  'ssat-upper': {
    splashRole: 'INDEPENDENT SCHOOL EXAMINER',
    tagline: 'Precision matters — wrong guesses carry a penalty.',
    beats: [
      {
        id: 'intro',
        kicker: 'SSAT UPPER',
        expression: 'confident',
        line: "I'm The Independent School Examiner. Analogies, quantitative reasoning, and dense reading — all with real SSAT scoring rules."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Remember the wrong-answer penalty (-¼ point)! Wild guessing hurts — leave a blank if you cannot narrow it down.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Prestige-tier exam! Clear the win line Solo to unlock strong Solar Relic, Elite Prism, and Rare Spark odds.'
      },
      {
        id: 'ready',
        kicker: 'NO CALCULATOR',
        expression: 'respect',
        line: 'Build a bridge sentence for every analogy, skip smartly when stuck, and stay composed. Ready?'
      }
    ],
    victoryLine: 'Poised, disciplined, and strategic — a standout Upper-level result.',
    defeatLine: 'A few risky guesses or tough analogies added up. Study the bridge words and try again!'
  },
  'ssat-middle': {
    splashRole: 'REASONING TEACHER',
    tagline: 'Smart strategy beats frantic guessing.',
    beats: [
      {
        id: 'intro',
        kicker: 'SSAT MIDDLE',
        expression: 'confident',
        line: "I'm The Reasoning Teacher. Let's test your vocabulary bridges, mental math, and close reading under real rules."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Watch the -¼ wrong-answer penalty! Eliminate clearly wrong choices first, and skip rather than blind-guess.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Clear the win threshold for boss loot — and go Solo to roll bonus Satchel catalysts!'
      },
      {
        id: 'ready',
        kicker: 'SHARP MINDS',
        expression: 'respect',
        line: 'Name the exact relationship in analogies and double-check word problems. Ready?'
      }
    ],
    victoryLine: 'Great reasoning and smart pacing — you handled the penalty rules like a pro!',
    defeatLine: 'A couple of sneaky distractors slipped through. Check your misses and jump back in.'
  },
  'ssat-elementary-4': {
    splashRole: 'THINKING EXPLORER',
    tagline: 'Every puzzle has a clue hiding in plain sight.',
    beats: [
      {
        id: 'intro',
        kicker: 'SSAT ELEMENTARY 4',
        expression: 'confident',
        line: "Hey explorer! I'm The Thinking Explorer — let's see how you tackle word puzzles, stories, and tricky math!"
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Read every word of math stories carefully — words like "left over" or "altogether" change the operation!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Reach the win score to open the boss chest — and Solo wins get a bonus chance at rare Satchel catalysts!'
      },
      {
        id: 'ready',
        kicker: 'ADVENTURE TIME',
        expression: 'respect',
        line: 'No wrong-answer penalty on Elementary, so give every question your best thoughtful shot. Ready?'
      }
    ],
    victoryLine: 'Awesome exploring! You solved the puzzles with steady focus.',
    defeatLine: 'Nice try, explorer! Peek at the tricky ones in Train and come back for the win.'
  },
  'ssat-elementary-3': {
    splashRole: 'CURIOSITY COACH',
    tagline: 'Slow down, read the clue, trust your brain.',
    beats: [
      {
        id: 'intro',
        kicker: 'SSAT ELEMENTARY 3',
        expression: 'confident',
        line: "Welcome! I'm The Curiosity Coach — today we're putting your words, stories, and number sense to a real timed test."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: "Don't rush the first answer that looks familiar — check all choices to be sure it matches the question!"
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Beat the win line for boss loot, and try Solo for a chance at rare Satchel catalysts!'
      },
      {
        id: 'ready',
        kicker: 'YOU GOT THIS',
        expression: 'respect',
        line: 'Take a deep breath, read carefully, and answer every question. Ready to start?'
      }
    ],
    victoryLine: 'Woohoo! Curious, careful, and victorious — great job!',
    defeatLine: 'Good effort! Check the tricky questions in Train and you will beat me next time.'
  },
  'naesin-h1-kor': {
    splashRole: 'HOMEROOM TEACHER',
    tagline: 'Textbooks, grammar rules, and sharp close reading.',
    beats: [
      {
        id: 'intro',
        kicker: '고1 내신 국어',
        expression: 'confident',
        line: '담임 선생님입니다. School-exam Korean checks every literary device, grammar rule, and line of nuance.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Watch <보기> conditions and "적절하지 않은 것은?" — missing a negative stem costs free points!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Clear the win target under the clock — Solo runs also roll rare Satchel catalyst drops.'
      },
      {
        id: 'ready',
        kicker: 'EXAM BELL',
        expression: 'respect',
        line: 'Underline the stem condition first, then verify every choice against the text. Ready?'
      }
    ],
    victoryLine: 'Top-of-the-class reading! Clean work on every detail.',
    defeatLine: 'A sneaky negative stem or <보기> detail slipped past. Review and try again!'
  },
  'naesin-h1-math': {
    splashRole: 'MATH TEACHER',
    tagline: 'Clean steps, zero careless sign slips.',
    beats: [
      {
        id: 'intro',
        kicker: '고1 내신 수학',
        expression: 'confident',
        line: '수학 선생님입니다. Polynomials, equations, and functions — fast, clean calculation wins high-school math.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Double-check negative signs, discriminants, and extraneous roots before bubbling your answer!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Hit the win line for boss loot, and conquer Solo for rare Satchel catalyst drop chances.'
      },
      {
        id: 'ready',
        kicker: 'BOARD READY',
        expression: 'respect',
        line: 'Keep your scratch work neat and verify the final step. Ready to begin?'
      }
    ],
    victoryLine: 'Crisp algebra and zero careless slips — well done!',
    defeatLine: 'One sneaky sign or condition tripped you up. Check the steps and rematch!'
  },
  'naesin-h1-eng': {
    splashRole: 'ENGLISH TEACHER',
    tagline: 'Grammar, flow, and exact context clues.',
    beats: [
      {
        id: 'intro',
        kicker: '고1 내신 영어',
        expression: 'confident',
        line: '영어 선생님입니다. Grammar spotting, vocabulary in context, and paragraph coherence — all under real timing.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'In grammar items, trace the true subject and active vs. passive voice — never judge by how a phrase merely sounds!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Beat the win line in timed battle mode — Solo victories roll bonus Satchel catalyst drops.'
      },
      {
        id: 'ready',
        kicker: 'READY TO READ',
        expression: 'respect',
        line: 'Check pronouns, verb agreement, and connectors carefully. Ready to start?'
      }
    ],
    victoryLine: 'Spotless grammar and smooth comprehension — bravo!',
    defeatLine: 'A tricky participle or connector got you. Review the notes and jump right back in.'
  },
  'naesin-h1-intsoc': {
    splashRole: 'GEOGRAPHY TEACHER',
    tagline: 'Maps, regions, and human systems connected.',
    beats: [
      {
        id: 'intro',
        kicker: '고1 내신 통합사회',
        expression: 'confident',
        line: '지리 선생님입니다. Climate zones, human rights, markets, and global maps — every clue connects.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Check hemisphere seasons and map legends before jumping to a conclusion!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Clear the win threshold for boss loot — go Solo for bonus rare Satchel catalyst rolls!'
      },
      {
        id: 'ready',
        kicker: 'COMPASS SET',
        expression: 'respect',
        line: 'Read the map clues first, connect the concept, and move smoothly. Ready?'
      }
    ],
    victoryLine: 'Mapped it out flawlessly! Sharp eye on every clue.',
    defeatLine: 'One regional or concept mix-up got in the way. Check the explanation and retry!'
  },
  'naesin-h1-intsci': {
    splashRole: 'BIOLOGY TEACHER',
    tagline: 'Observe the diagram, follow the mechanism.',
    beats: [
      {
        id: 'intro',
        kicker: '고1 내신 통합과학',
        expression: 'confident',
        line: '생물 선생님입니다. Cells, reactions, motion, and Earth cycles — let’s see how cleanly you connect the concepts.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Watch labels on diagrams and arrows of flow — reversing direction flips true into false!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Hit the win line under the timer, and play Solo to unlock rare Satchel catalyst rolls.'
      },
      {
        id: 'ready',
        kicker: 'MICROSCOPE FOCUSED',
        expression: 'respect',
        line: 'Trace each process step by step and check every statement. Ready?'
      }
    ],
    victoryLine: 'Clean scientific reasoning from start to finish!',
    defeatLine: 'A sneaky diagram detail caught you. Review the mechanism and come back!'
  },
  'hanja-kta-6': {
    splashRole: 'VILLAGE SCHOOLMASTER',
    tagline: 'One stroke changes the meaning completely.',
    beats: [
      {
        id: 'intro',
        kicker: '한자능력검정 6급',
        expression: 'confident',
        line: '훈장님이니라. Reading radicals, sounds, and meanings — every character carries centuries of wisdom.'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Watch look-alike characters that differ by just one radical or stroke! Check the radical first.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Reach the win score for boss loot — and Solo runs unlock rare Satchel catalyst rolls!'
      },
      {
        id: 'ready',
        kicker: 'INKSTONE READY',
        expression: 'respect',
        line: 'Look calmly at each radical and compound word. Ready to begin?'
      }
    ],
    victoryLine: '장하구나! Sharp eyes and steady mastery of the characters.',
    defeatLine: 'A look-alike character slipped past your brush. Practice those radicals and return!'
  },
  'lt-eng-e6': {
    splashRole: 'ACADEMY DIRECTOR',
    tagline: 'Placement tests reward calm, careful reading.',
    beats: [
      {
        id: 'intro',
        kicker: 'ENGLISH LEVEL TEST',
        expression: 'confident',
        line: '어학원 원장입니다. Ready to show your real reading, vocabulary, and grammar level?'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: "Don't skim past small words like 'not', 'except', or 'before' — they flip the whole answer!"
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Beat the win line for boss loot, and run Solo for a chance at rare Satchel catalysts.'
      },
      {
        id: 'ready',
        kicker: 'STEP RIGHT IN',
        expression: 'respect',
        line: 'Read each prompt cleanly and trust what the sentence says. Ready?'
      }
    ],
    victoryLine: 'Top-class placement! Your reading and grammar stood out.',
    defeatLine: 'A couple of tricky details tripped you up. Review your misses and try again!'
  },
  'lt-math-e6': {
    splashRole: 'PLACEMENT TEST TEACHER',
    tagline: 'Deep elementary thinking plus early middle-school leaps.',
    beats: [
      {
        id: 'intro',
        kicker: 'MATH LEVEL TEST',
        expression: 'confident',
        line: '레테 선생님입니다. Word problems, fractions, ratios, and early algebra — let’s see your problem-solving power!'
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Check units and whether the problem asks for the part or the whole before writing your final number!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Hit the win score for boss loot, and go Solo to roll bonus rare Satchel catalysts!'
      },
      {
        id: 'ready',
        kicker: 'SCRATCHPAD READY',
        expression: 'respect',
        line: 'Draw a quick sketch when stuck and check your arithmetic once. Ready?'
      }
    ],
    victoryLine: 'Awesome problem solving! Clean thinking all the way through.',
    defeatLine: 'A sneaky unit or ratio twist got past you. Review the steps and rematch!'
  },
  'tosel-ba': {
    splashRole: 'LISTENING EXAMINER',
    tagline: 'Sharp ears catch the twist in the second sentence.',
    beats: [
      {
        id: 'intro',
        kicker: 'TOSEL BASIC',
        expression: 'confident',
        line: "I'm The Listening Examiner. Clear ears, quick focus, and practical everyday English — let's test your reflexes!"
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Wait until the speaker finishes! They often mention a first plan, then say "Actually, let’s..." to reveal the real answer.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Reach the win target under real timing — Solo wins roll bonus rare Satchel catalysts!'
      },
      {
        id: 'ready',
        kicker: 'EARS UP',
        expression: 'respect',
        line: 'Listen all the way to the end of each clip and lock in your answer. Ready?'
      }
    ],
    victoryLine: 'Golden ears! You caught every detail without flinching.',
    defeatLine: 'A last-second twist in the dialogue snuck by. Listen again in review and come back!'
  },
  'a2-key-schools': {
    splashRole: 'CAMBRIDGE EXAMINER',
    tagline: 'Short signs, messages, and exact everyday meaning.',
    beats: [
      {
        id: 'intro',
        kicker: 'A2 KEY FOR SCHOOLS',
        expression: 'confident',
        line: "I'm The Language Examiner. Notices, messages, and short listening clips — clear everyday English at its finest."
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Read signs and notices word-for-word: times, prices, and who must do what are where the traps hide!'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Clear the win score for boss loot, and go Solo for a shot at rare Satchel catalysts!'
      },
      {
        id: 'ready',
        kicker: 'ALL SET',
        expression: 'respect',
        line: 'Stay calm, check every detail in the message, and enjoy the challenge. Ready?'
      }
    ],
    victoryLine: 'Brilliant job! Clear, accurate reading and listening throughout.',
    defeatLine: 'One little detail on a notice or clip got missed. Review it and beat me next run!'
  }
};

export function getBossIntroScript(
  examKey: string,
  examNameEn?: string
): BossIntroScript {
  const tailored = TAILORED_SCRIPTS[examKey];
  if (tailored) return tailored;
  const boss = BOSSES[examKey];
  const label = boss?.nameEn || examNameEn || 'The Arena Examiner';
  return {
    splashRole: 'EXAM INSPECTOR',
    tagline: 'Real time limits. Real grading. Zero shortcuts.',
    beats: [
      {
        id: 'intro',
        kicker: 'CHALLENGER APPROACHES',
        expression: 'confident',
        line: `I'm ${label}. Step into the exam room and show me what you can do under real timing.`
      },
      {
        id: 'trap',
        kicker: 'WATCH THE #1 TRAP',
        expression: 'warning',
        line: 'Read the stem completely before locking your answer — rushing past one qualifier is the easiest way to drop points.'
      },
      {
        id: 'stakes',
        kicker: 'THE STAKES',
        expression: 'intense',
        line: 'Clear the win line to claim the boss chest — and take it strictly Solo to unlock rare Satchel catalyst rolls!'
      },
      {
        id: 'ready',
        kicker: 'READY TO BEGIN',
        expression: 'respect',
        line: 'Keep your pace steady, verify your work, and give it your best sitting. Ready?'
      }
    ],
    victoryLine: 'Well played! You cleared the win line with real poise.',
    defeatLine:
      'Tough battle! Review your misses in Train and come back for the rematch.'
  };
}
