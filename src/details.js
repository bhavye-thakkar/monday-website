// The words of a job's full view, by the ids of jobs.js. Checked against the code at git tag v0.4.1: check there again before changing a claim.
// Every `say` goes to its own job through jobFor(). Later versions do more (shopping lists, to-dos by voice): leave that out until they are public.
//   head: headline · does: what it does for you · steps: from your words to the finished job · asks: when it asks, or what it won't do · finds: where it is

export const DETAILS = {
  // app/README.md (computer control), core/computer.py, core/executor.py, core/router.py (_permit, _ASK_LABEL), core/hotkeys.py
  operator: {
    head: "Your apps, run for you.",
    does: "It uses your PC the way you do: opens apps, clicks, types, switches windows and turns the volume or the brightness up and down. After each step it looks again to see whether it worked.",
    steps: [
      "Say it plainly. Two things in one breath is fine.",
      "Monday does them one by one, in the apps you already have.",
      "It checks each step, and stops to tell you if one didn’t work.",
    ],
    say: ["open Notepad and type hello", "set the volume to 30", "take a screenshot"],
    asks: "Clicking Send, Pay or Delete waits for your yes, and so does pressing Enter in a messaging app. It never types passwords or card numbers.",
    finds: "Type it in Chat. Or hold Ctrl+Space in any app and say it, once you’ve fetched Monday’s ear under Extra parts in Settings.",
  },

  // core/monday.py (research, search_text, OFFLINE_RESEARCH), core/research.py, core/chrome.py, core/router.py (_permit: download), core/qtwindow.py (Browser page)
  researcher: {
    head: "Reads the pages, shows its sources.",
    does: "It searches the web, opens the pages and reads them, then writes you one answer. Numbers in the answer lead to the sources underneath. Ask for the latest and it brings headlines with their dates.",
    steps: [
      "Ask a question, or name the site you want read.",
      "Monday reads the pages in its own Chrome, out of your way.",
      "The answer lands in Chat, sources and all.",
    ],
    say: ["find out what’s new in home batteries", "what’s the latest news about electric cars", "compare heat pumps and gas boilers"],
    asks: "Reading is safe, so it just reads. Downloading a file asks you first, a captcha is yours to solve, and when it’s offline it says so instead of guessing.",
    finds: "Ask in Chat, and watch the pages go by on the Browser page, under More.",
  },

  // core/notch.py (KINDS, ACTIONS, KIND_ACTIONS, RUNS, examine), core/qtnotch.py (take_file, file_action), core/caution.py, core/qtwindow.py (Chat: Attach a file)
  reader: {
    head: "The short version, please.",
    does: "It reads PDFs, Word files, slides, spreadsheets and plain text, and tells you what’s inside. Take the summary, the key facts, or ask a question of your own. Code and pictures work too.",
    steps: [
      "Drag a file onto the notch at the top of your screen.",
      "Press Summarize, Ask about it or Pull out the facts.",
      "The answer shows up in the notch, and your file stays as it was.",
    ],
    say: ["summarize this PDF", "pull out the key facts", "what does this contract say about notice"],
    asks: "It reads a copy of files up to 100 MB, and never runs a program you drop. A file can hide orders of its own, so after reading one Monday asks before a risky step you didn’t ask for yourself.",
    finds: "Drop the file on the notch, or press + beside the box in Chat.",
  },

  // core/minutes.py, core/meeting.py, core/uploads.py, core/parts.py, core/router.py (minutes_cmd), core/qtwindow.py (MOM page), app/README.md (MOM and Upload meeting)
  notetaker: {
    head: "You talk. It takes notes.",
    does: "It listens to the room, the call or both, and writes the lines down as people speak. Then it pulls out the decisions, the action items and the deadlines, each tied to the line it came from. It can read a recording you already have, too.",
    steps: [
      "Say “start the minutes” or press Start MOM. No bot joins the call.",
      "It keeps the voices apart as Speaker 1 and Speaker 2, until you name them.",
      "Say “stop the minutes”, and it writes the meeting up for Word, PDF or your notes.",
    ],
    say: ["start the minutes", "find the meeting where we discussed the budget", "show me all pending action items from my meetings"],
    asks: "It never records by itself. Your words, the button or its shortcut start it, and the notch shows it while it does. Google’s recognizer reads what is said (and Wispr Flow, if you have it), unless you set “Words read by” to “This PC”.",
    finds: "The MOM page (minutes of a meeting) in the sidebar. Fetch Meeting notes first, under Extra parts in Settings.",
  },

  // core/router.py (office_steps, _permit: office), core/executor.py (_office, make_document), core/office.py (KINDS, available, target)
  writer: {
    head: "A real file, ready to open.",
    does: "One sentence becomes a Word document, a PowerPoint deck, an Excel sheet or a PDF. When you’re online it usually reads up on the subject first, then lists its sources at the end.",
    steps: [
      "Say which kind of file, and what it’s about. Say how long, if you care.",
      "An AI writes the text, and Monday builds the file in Office while you watch.",
      "It saves it, counts the pages, slides or rows, and hands you the file.",
    ],
    say: ["make a PowerPoint about solar roofs with 6 slides", "create an Excel sheet of monthly expenses", "write a letter to my landlord in Word"],
    asks: "It doesn’t ask, because it only ever adds a new file and never writes over one of yours. It needs Word, PowerPoint or Excel on your PC.",
    finds: "Ask in Chat, and the finished file comes attached to the answer.",
  },

  // core/monday.py (execute, check_code, TEST_REPAIRS), core/evidence.py, core/done.py, core/notch.py (STATES: verified, unverified), core/qtwindow.py (Agents office), app/README.md (Approvals)
  foreman: {
    head: "The agent types. Monday checks.",
    does: "It hands the job to Claude Code, Codex, Gemini CLI, Kilo Code or Grok Build. Then it follows what really changed and reads the test results for itself. If the change broke a test, the agent gets it back to fix, twice unless you set another number.",
    steps: [
      "Name the agent, the job and the project. Forget the project and Monday asks.",
      "The agent works in that project while Monday keeps track of its edits and commands.",
      "Monday reads the tests, and calls it Verified only when they pass.",
    ],
    say: ["ask Codex to fix the failing test", "ask Claude Code to fix the menu in my shop project", "run the tests and tell me what’s wrong"],
    asks: "Claude Code and Codex edit inside your project freely, and ask you before anything outside it. You install the agents and sign in yourself.",
    finds: "Ask in Chat, then see who is at which desk in Agents office, under More.",
  },

  // core/router.py (_permit, permit, _REQUEST_RISK, _CMD_RULES), core/power.py, core/files.py, core/monday.py (PERMISSION_TIMEOUT_S), core/qtnotch.py (approvals)
  doorman: {
    head: "Risky things wait for you.",
    does: "Every job passes the doorman first. Safe ones go straight through, risky ones wait for you, and a few are turned away for good. Fixed rules make that call: an AI can add a stop, never take one away.",
    steps: [
      "You ask for something risky, like deleting a file.",
      "A card says exactly what will happen, with Approve and Deny.",
      "Approve, and it runs. Deny, or leave it for 15 minutes, and it doesn’t.",
    ],
    say: ["delete draft.txt from my desktop", "shut down the PC", "install VLC"],
    asks: "It asks every time before it deletes a file, installs a program, pays, sends a message or shuts the PC down. A file you ask it to delete goes to the Recycle Bin. It never types your passwords, wipes a drive or touches Windows Security.",
    finds: "The card waits in Chat and in the notch at the top of your screen.",
  },

  // core/remind.py, core/monday.py (_remind_loop, ring), core/qtwindow.py (Tasks page, Window._ring)
  timekeeper: {
    head: "It rings when you said.",
    does: "Reminders, timers and alarms from one plain sentence. When it’s time, Monday says it out loud, with a tone and a notification. It can repeat, too: every hour, every weekday, every Monday.",
    steps: [
      "Say what and when.",
      "Monday sets it, then tells you the time it understood.",
      "It rings. Say “snooze it” if you need a little longer.",
    ],
    say: ["remind me every weekday at nine to stretch", "wake me up at 7", "set an alarm for six tomorrow"],
    asks: "If it can’t read the time, it sets nothing and says so. If your PC was off or asleep, it rings once Monday is back and tells you when it was meant for.",
    finds: "The Tasks page, under Reminders, timers and alarms, where each one has a Cancel button.",
  },

  // core/media.py (spotify_play, control, now_playing), core/router.py (music_target, NOTCH_PAGES), app/README.md (what you can say)
  dj: {
    head: "Name a song. It plays.",
    does: "It finds the song in Spotify, presses Play on the best match and checks with Windows that it started. Pause, skip and “what’s playing” work with whatever is on, a video in your browser included.",
    steps: [
      "Say a song, an artist, or “my liked songs”.",
      "Monday looks it up in Spotify and picks the result that fits your words.",
      "It says “playing” once Windows does. If something else came on, it tells you.",
    ],
    say: ["play some jazz on YouTube", "skip this song", "play my liked songs"],
    asks: "Playing music is safe, so it doesn’t ask. Songs by name need the Spotify app on your PC, with you signed in, unless you say “on YouTube”.",
    finds: "Say “open the music page” and the player opens in the notch.",
  },

  // core/remote.py (pairing, PAIR_CODE_S), core/qtwindow.py (Phone page), core/notices.py, mobile/lib/ui at phone 0.4.0 (pair_screen, screen_page, files_page, approvals)
  courier: {
    head: "Your PC, from the sofa.",
    does: "It links your Android phone to your PC. Send a job, watch the screen, fetch a file or answer a question from the next room. The work itself stays on the PC.",
    steps: [
      "On the PC, turn on Phone access and press Show a pairing code.",
      "Scan it with the Monday app, or type the 12 digits. It works once, for two minutes.",
      "Send a job from the phone, and follow it there while the PC does it.",
    ],
    say: ["open your phone settings", "is my phone connected", "pair my phone"],
    asks: "Phone access is off until you turn it on, and you can revoke a phone whenever you like. A switch in the phone app makes every Allow ask for its screen lock first.",
    finds: "On the PC it’s Settings, then Phone; on the phone it’s the Monday app, on the same Wi-Fi.",
  },

  // core/qtnotch.py (circle, _circled), core/qtoverlay.py (Circle, marks), core/notch.py (CIRCLE_ACTIONS), core/monday.py (asks_about_screen), core/router.py (_POINT), core/desktop.py (tray menu)
  tutor: {
    head: "Circle it. Get it explained.",
    does: "Draw a ring around anything on your screen and ask what it is: an error, a chart, a form in small print. It answers in plain words. Ask where a button is, and Monday circles it for you.",
    steps: [
      "Press Ctrl+Alt+C and circle the part that puzzles you.",
      "Press What’s this? in the notch, or type your own question.",
      "An AI that can see pictures looks at that part and explains it.",
    ],
    say: ["read this error and explain it", "what does this mean", "circle the save button on my screen"],
    asks: "When you circle something, the AI gets that part and some of what’s around it, not your whole screen. When Monday circles something for you, it only draws and clicks nothing.",
    finds: "Press Ctrl+Alt+C in any app, or right-click Monday’s tray icon and choose Circle and ask.",
  },

  // core/side.py, core/goals.py, core/qtwindow.py (Tasks page), core/router.py (goal_cmd, ui:page)
  listkeeper: {
    head: "Your list, next to its own.",
    does: "It keeps your to-dos on the same page as the tasks Monday does for you. Tell it a goal and it writes a short plan into your to-dos, does its own steps and waits at yours.",
    steps: [
      "Type a to-do on the Tasks page, or tell Monday a goal.",
      "A goal becomes a few steps. Some are Monday’s, some are yours.",
      "Say “start my goal”. It ticks a step of its own only once that work has come back done.",
    ],
    say: ["show my tasks", "my goal is to clear my to-do list by Friday", "step done"],
    asks: "A plan starts only when you say so. A step that costs money always waits for you.",
    finds: "The Tasks page in the sidebar, under Your to-dos.",
  },
};
