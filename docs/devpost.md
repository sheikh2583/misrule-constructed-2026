# Misrule: Devpost write-up

**Tagline:** A detective game where you catch the bad rule behind a wrong maths answer.

**Track:** App/Software Development
**Theme:** Understand and Diagnose, with Explain and Explore

**Try it:** https://sheikh2583.github.io/misrule-constructed-2026/
**Code:** https://github.com/sheikh2583/misrule-constructed-2026
**Video (2:07):** https://youtu.be/xwbtiwoYaqM

**Misrule is a detective game about why answers are wrong.** 26 creatures whisper bad maths rules to students. You read the clues, choose what to ask next, and catch the creature by making its own rule fall apart. Catch enough of them and you face the boss of each world, and at last King Misrule, who taught them all. You win by understanding a mistake, not by getting a perfect score.

Behind the game is a diagnosis engine that teachers can use with a real class. On simulated students using one of its 26 rules and slipping on 1 answer in 10, it named the right rule 93.5% of the time and a wrong one 0.1% of the time.

**Start here:** open the link, sweep the glass over the eyes in the dark, and press *Catch it*. Dot, the guide, walks you through it.

## The problem

A student writes 1/2 + 1/3 = 2/5. The teacher marks it wrong. The student does ten more, and gets ten more wrong in the same way.

That student is not careless. They have a rule: add the tops, add the bottoms. They are using it perfectly. A cross tells them the answer is wrong, but not that the rule is, so ten more questions are ten more chances to use it.

This is common, and hard to see from the front of a class:

- About **4 in 10** students who made subtraction errors had a faulty rule that could be diagnosed (VanLehn, 1982).
- **62%** of 333 Melbourne students showed whole-number thinking about decimals at some point in Grades 4 to 6, such as believing 0.25 is bigger than 0.3 because 25 is bigger than 3 (Steinle & Stacey, 2004).
- Physical science teachers knew the right answer to misconception questions **82.5%** of the time, but picked the most common wrong answer only **42.7%** of the time (Sadler & Sonnert, 2016).

Marking shows *that* a student is wrong. Teachers and students need to know *why*, quickly enough to act on it.

## The idea

**What if a wrong answer is the right use of a wrong rule?** Then a page of mistakes is not a low score. It is evidence, and reading evidence is a detective's job.

So we gave each faulty rule a face. Flipper always takes the small digit from the big one. Addle adds the tops, then the bottoms. The mistake belongs to the creature and not to the child, so it is something to catch and not something to be ashamed of.

Researchers built BUGGY to read subtraction errors in the 1970s, and SMART::tests in Melbourne covers 66 topics today. Misrule builds on that work and takes the next step: the player breaks the rule themselves.

## The solution

**The game.** Every case has four steps, and each one asks for understanding:

1. **Find it.** A student has written 50 − 21 = 31. Several creatures could be behind it. Choose another sum to ask, then accuse the one whose trick explains every clue.
2. **Prove it.** Predict the student's next wrong answer. You can only do that if you can think the way they do.
3. **Trap it.** Pick the sum where the creature's rule looks impossible. Flipper has to claim that 100 − 99 = 199, and a picture shows why that cannot be.
4. **Fix it.** See a way that works, then use it on a new sum.

**No manual to read.** Your first catch teaches itself: judge the sum, tap each creature to hear its trick, ask one question, find the match. Extra explanations wait behind a tap.

A wrong accusation is answered with a reason: "Not Stick-on. On 6 − 10 its trick gives −4, not 4." There is no timer. Stars reward asking good questions and thinking before accusing.

**A reason to keep going.** The creatures live in five worlds, one for each topic, with 26 levels to clear. Later levels are sneakier: a student can hold a bad rule and still get the first answer *right*, or two or three students can each have a different creature.

- **Five bosses and a King.** A boss fight mixes everything: name the trick, predict its answer, break it, undo it. King Misrule draws on all five worlds. A miss costs a heart and always explains why.
- **Boosters** help you think and never think for you: a lens rules out one wrong choice, and a shield forgives one wrong step.
- **Combos, stars, ranks and quests** pay for reasoning well. Three new quests arrive each day, along with a case of the day.
- **Nine original songs**, one for each world and for the bosses. The boss theme speeds up when its health is low.

**For a student's own mistakes.** *Check* asks a few questions, each chosen to tell the possible rules apart. It says the rule back in plain words and shows which answers gave it away. Then the student uses their own rule on a problem where it falls apart. Someone who adds tops and bottoms gets 1/2 + 1/2 = 2/4, and sees on a bar that they added a half and gained nothing. A method that works comes next, with three new questions the old rule would get wrong.

**For a teacher.** Print one short worksheet and paste in the answers. The class is grouped by the rule behind the mistakes, not by score, with something to teach each group: "five students are adding the bottoms". With no computer in the room, the printed marking key does the same job by eye.

**To see inside it.** *Play a part* lets you pretend to hold a faulty rule and watch the app work it out, with every belief and every choice of question on show.

It covers 26 faulty rules in five topics: adding fractions, column subtraction, negative numbers, comparing decimals and simple equations. It works on a phone and by keyboard, has labels for screen readers, needs no account, and opens offline after one full visit. Names and answers never leave the browser.

## Results

**The game is fair.** Automated tests open 2,600 cases, covering all 26 creatures. Every one can be solved by reasoning, without a guess, and every creature can be trapped by its own rule. The tests also play 1,800 boss rounds. Each has exactly one right choice and a reason ready for every wrong one.

**The engine is accurate.** We tested it on thousands of simulated students, each following one of its 26 rules and slipping on 1 answer in 10. The random seed behind the published results played no part in choosing the settings.

- **93.5%** were given the right rule, and **0.1%** a wrong one.
- **4.7 questions** were needed on average.
- **0 of 1,000** students using the correct method were given a faulty rule.
- **96.1%** of its best guesses were right after three questions, against 81.7% when questions were picked at random.
- **73% to 93%** of students were diagnosed from one printed worksheet, depending on the topic.

[The full evaluation](https://github.com/sheikh2583/misrule-constructed-2026/blob/main/docs/evaluation.md) also covers heavier slipping, students who waver between methods and rules the app has never seen. One command reproduces it.

## How it was built

TypeScript, React and Vite, on GitHub Pages. Each faulty rule is a small program that writes the lines a student would write. The app compares a student's answers with all of them, updates its belief with Bayes' rule, and asks the question expected to tell it most. The game uses the same rule programs, so every clue, wrong prediction and trap follows from the rule itself. There is no AI model inside, so the same answers always lead to the same diagnosis.

475 automated tests check it, including answers for every rule worked out by hand before the code was written.

**AI use.** I directed the project and made it a game: the opening screen, levels, boosters, quests, changing music and final bosses were my calls. I used Claude Code, an AI coding tool, to write most of the code and text, to help find and check the sources, and for independent reviews of the maths and the code.

## Challenges

- **Guessing must not beat thinking.** If you accuse a creature while another suspect still fits, Dot calls it lucky and you lose a star. The winning move is a better question.
- **Different rules can give the same answer.** So Misrule picks questions that separate them, and tries a new kind of question before it names one. A lucky match is not enough.
- **A wrong label can stick to a child.** So it only names a rule after three matching wrong answers, says "your answers today fit one rule", and has "I cannot tell" as a real answer. When students held a rule it had never seen, it chose that answer 73.6% of the time.

## What comes next: real classrooms

1. **Check the game teaches.** Two class visits with students aged 10 to 13. They explain one faulty rule in their own words before and after playing ten cases. We compare the two explanations, not their scores.
2. **Check the diagnosis.** Four weeks, 2 schools, about 60 students aged 10 to 13. A teacher who has not seen Misrule's result asks each student to explain two answers aloud, and we count how often the two agree. *We go on only if the interviews support at least 7 in 10 of the rules it names.*
3. **Check that it lasts.** The same students answer a second set of questions two weeks later, which tells teachers how fresh a class report needs to be.
4. **Check that it helps.** One term, about 8 classes. Half break their own rule and half see only the correct method, for the same time. We compare fresh questions two weeks later. In Bell's work on this kind of teaching, learning still held two months later in two of three experiments.
5. **Add missing rules.** When many students in a class get "I cannot tell" on the same question, that points to a rule we do not have yet.

## Main sources

- Brown & Burton (1977), *Diagnostic Models for Procedural Bugs in Basic Mathematics Skills*. https://files.eric.ed.gov/fulltext/ED159036.pdf
- VanLehn (1982), *Empirical Studies of Procedural Flaws, Impasses, and Repairs in Procedural Skills*. https://files.eric.ed.gov/fulltext/ED245880.pdf
- Steinle & Stacey (2004), *A Longitudinal Study of Students' Understanding of Decimal Notation*, MERGA 27.
- Sadler & Sonnert (2016), *Understanding Misconceptions*, American Educator. https://www.aft.org/sites/default/files/ae_spring2016sadler-and-sonnert.pdf
- Bell (1993), *Some Experiments in Diagnostic Teaching* (abstract). https://eric.ed.gov/?id=EJ471677

The full list, with what was read of each, is on the app's Evidence page.
