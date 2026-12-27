# Founder’s Guide for Orca

**Turn an idea into a next step in [Orca Desktop](https://orca.dev/).** You can use the chat you already have. No team setup or second subscription required.

## Start here

Open a project in Orca Desktop and choose the **book** in the right sidebar. **Live Mentor** shows what Orca last reported, one recommended step and a button to get started. Try asking **“What’s happening?”** or **“What should I do next?”**

- **Coaching mode** lets you choose how much help you want. See [Set up new Codex chats](#set-up-new-codex-chats) to use that choice beyond the sidebar. **Why this step?** shows what came from Orca and what came from your Build Board.
- **Walk me through it** gives an example and a way to check the result. A waiting chat comes first, then a failed check you can address. Otherwise, look for decisions, work to test or an unfinished step with its prerequisites met. A chat marked done does not verify a task.
- **What updates automatically?** While the panel is open, the Guide checks the selected workspace again when Orca reports a change. The time beside Live Mentor is the last check, not when work started. A change like **working → waiting** requires the same identifiable session and increasing status times. If updates are missing, check the original chat before repeating work.
- **What stays private?** The Guide uses local rules, not an AI service. It cannot see your screen, read chat messages or check your code. It never sends anything, runs a command or approves work. Status updates do not overwrite drafts in the same project. Changing projects or losing access clears temporary drafts.

- **Already have a task?** Choose **Continue building**, **Work through this decision** or **Test this step** on the suggested task. You can change the selection. Describe what success looks like, review the plan, then try the preview and record the results. This updates your board, not your code. A chat that needs a reply takes priority.
- **Starting fresh?** In **Ask Founder’s Guide**, type a goal like “Make signup easier on a phone” and choose **Help me with this**. To keep it, expand **Save a next step**, enter a short title or choose **Use my goal as the title** for goals up to 60 characters. Check the title before choosing **Add to Build Board**. Only that title becomes a task. Saving requires a workspace with autosave.

### Set up new Codex chats

1. Open **Live Mentor → Coaching mode** in your project. Choose **Build with me** for decisions and checks, **Teach me** for short lessons, **Explain like I’m 8** for one simple step or **Build for me** for concise results. The example changes immediately. Autosave remembers your sidebar preference here.
2. To use it in chat too, choose **Review Codex setup**. Review the one-time request, select all its text and drag it into an empty **Codex chat** in this same project folder. Check the destination and send it yourself. The request asks Codex to preview one marked section in the project's `AGENTS.md` and wait for explicit permission before editing. Review the proposal and approve separately only if you want it. Do not share or commit personal preferences by mistake.
3. After Codex confirms the edit, open **New Tab (+) → menu next to Codex → Launch chat** in the same folder. Ask **“What coaching mode does this project specify? Reply with its name or none. Don’t use tools.”** If it matches, select **I checked a new chat**. That records your observation, not an automatic file check.

You don't need a special command in subsequent chats. [Codex reads project instructions at startup](https://developers.openai.com/codex/guides/agents-md/). Existing chats, separate working copies, bots and other providers may not use them. Overrides, nested instructions and size limits can change the result. If the check fails, confirm the folder and ask Codex to explain the conflict without editing anything.

**Change or stop:** Pick a different style or **Off** and review the corresponding request. Send it once in that folder and review the proposal before approving. Off requests removal of only the marked block, leaving the file. Check again in a fresh chat. Clearing sidebar data, private sessions, uninstalling or forgetting a confirmation do not change project instructions. The Guide never edits your project or sends messages.

### Coach me on a feature

Choose an unfinished feature under **Coach me on**. Live Mentor follows that feature, even when another chat finishes. If checkout needs a working cart first, it takes you to the cart check. A request for your input still comes first. **Suggest for me** returns to automatic priorities.

- **Show my check** reveals the test you wrote for the recommended step. If you already recorded a successful main check, the Guide can point you to the remaining mistake check. Only you can confirm the result.
- **Find a matching chat → Compare task names** compares the feature name locally with assigned task names Orca reports. Many chats have no assigned task. A single exact match is a suggestion, not proof. Check the original chat before choosing **Link for now**. Chat numbers belong to the Guide, not Orca’s tab order.
- **No match?** You can still follow the board. If Orca identifies chats, choose one yourself under **Show full Guide → Edit features**. That manual link takes precedence.
- **Stop matching** or **Unlink chat** ends comparison. A temporary link goes away when the match is lost. Choosing another focus, changing workspaces or leaving the panel clears the temporary choice.

Try **“Please keep building.”** in Ask with a feature selected. It returns you to that feature’s next step without drafting a new request.

### Is it ready to merge?

Ask **“Is it ready to merge?”** The Guide highlights a failed or unfinished check on your board. **Open this task** returns to that feature. A passing test on your board does not prove the change can join the main version. The Guide can’t see which tasks are included, automated checks, approvals or conflicts.

Choose **Draft a review request** to prepare a read-only question for your project chat. It includes no board notes, task names or original question. Nothing is sent or merged.

### Move a draft to chat without copy and paste

1. Open the project chat you want first. For a new Codex chat in Orca 1.4.323, choose **New Tab (+) → menu next to Codex → Launch chat**. Check that you see a message box, not a terminal.
2. In the Guide, ask for help or choose the draft button for your task. A task request uses its title, not your private notes or saved checks. Edit the message, then choose **Get ready to drag**. This protects the original while you drag.
3. Click in **Message for your chat**, select all (Ctrl+A on Windows/Linux or ⌘A on Mac), then drag the highlighted words into the **empty** chat box. Never drop into a terminal. If you can’t drag, use your keyboard’s Copy and Paste commands instead.
4. Check the destination, wording, paragraph spacing and chat permissions. Only press **Send** in chat if you want to proceed. On failure, check the destination before retrying. **Edit draft** unlocks the original.
5. Return to the task to try the result. The Guide cannot see where a draft landed, read replies, approve changes or send messages. It uses local rules, not an AI service. A chat may use your plan and act with its own permissions.

Tested with native Codex and Claude chat boxes on Orca Desktop 1.4.323 for Windows. Other chat surfaces may handle drops or line breaks differently.

Lost? Try **Find my project chat** or **Start a new chat**. Orca’s App Rail is for navigation and Activity Center for alerts. You can name chats temporarily under **Show full Guide → Name your chats** and ask where to find a label (three or more characters). Chat labels are your own notes, not a search of message history.

**Privacy:** Leave out passwords, file locations and personal details. Review text before sharing it. Drafts are temporary; changing workspaces or losing access clears them. Use **Show full Guide → Privacy and saving** for private sessions. The Guide cannot watch your screen or highlight another window.

## Optional: work with a team

Under **Optional: work with a team**, choose **Practice the clicks** to rehearse in a pretend sidebar or **My mission** to follow the team checklist. Practice doesn’t create bots or send messages. For the other tools, including Mission Control and the Build Board, choose **Show full Guide**.

## Build My Team

Open **Build My Team** under Mission Control. Your first mission is to build a team and test one small improvement. Choose a goal, reuse or create three roles, check the group in Orca, review one proposed change and try it yourself. Already have **Founder’s Guide Team**? Check Guide Designer, Guide Builder and Guide Reviewer instead of creating duplicates.

The checklist saves your goal, step, role checks, group confirmation, decision and test outcome in this workspace unless you start a private session. Leave out private details. The Guide cannot see your bots, send messages, approve changes or verify a result. You do those things yourself. **Restart mission** clears only this checklist.

Prefer one chat? Expand **Just help me choose one role**. Choose your immediate goal and an available agent for a suggested role and message. These quick choices are temporary.

Try a single chat first. For recurring work, expand **Optional: create a reusable bot**. Check the project, agent and permissions in Orca; the role description is guidance, not an access restriction. One subscription can support different roles in separate chats, subject to plan limits. If work is underway, Mission Control and the Build Board come first.

## I’m stuck

Near the top of the sidebar, open **I’m stuck**. Choose what you see, try the first suggestion, then expand **Still stuck?** for a follow-up. **Explain a word** gives a plain-English meaning and example. Build with me also explains prerequisites, previews and live releases where you encounter them.

The Guide suggests a topic based on status, not chat contents. Your selection is temporary, never sent or saved. You can still open help without a selected project or when status is unavailable.

## Build with me

Open a workspace and select the book icon. Under **Build Board**, try **Plan a first version → Study tool** or write your own plan. Check the preview, then choose **Add plan to board**. Already have a board? Open **Build with me** and choose a feature.

1. **Ask for a plan.** Write one observable test. Review the suggested wording and copy it into your agent chat yourself. Mark Building when the plan makes sense.
2. **Build one small change.** Check the chat before asking for work. If you need a decision, pause and use **Edit features → Pick up later**. Mark the feature ready when you have a preview.
3. **Try it yourself.** Use sample data. Record your main result and how the app handles a common mistake. If a check fails, expand **It didn’t work** to prepare an editable bug report. Review it before dragging it to an empty project chat. Changing a check clears unkept notes.

**Returning to a fix?** Choose **Return to Building → Keep my report** to carry your draft or unfinished notes into **My earlier report**. It stays in memory for the same task while you fix and retest. You can also stay on the test or discard the report without clearing the failure. Clear the earlier report before starting a different one. Switching tasks or workspaces, verifying the task or reloading the Guide clears it. Only test results follow your board’s saving preference. The Guide never sends a report or publishes your app.

The walkthrough uses the board’s saved stage and next check. Select a feature to resume it. Test wording appears in the planning example, so leave out sensitive information. The Guide doesn’t send it.

**Did the fix actually work?** Ask that question in the Guide and choose a task with a failed check. When you have an updated preview, choose **Guide my retest**. Repeat the original steps with sample data, then try a common mistake. **Same problem** or **Different problem** keeps the task open. Only choose **Confirm both checks** if you saw both results yourself.

**Still having trouble?** After a failed retest, describe what you saw using sample details. Choose **Draft a chat update**. The draft combines the check you tried, whether the problem changed and your new observation. It leaves out your feature title, saved notes and earlier report. Edit the draft and choose **Get ready to drag**. Only you can send it in your project chat. **Return to Building** clears the update and keeps the failed check. **Discard update** lets you start over without changing the earlier report.

## Ready to Launch?

Open **Build Board → Ready to Launch?** to see what to do before inviting a tester. Everything outside Ideas counts. Failed checks and required ideas still matter. Verify the included features first, then walk through the full task, privacy, charges and messages, feedback and how to stop the trial.

The Guide remembers feature numbers and checked boxes in this workspace unless you’re in a private or temporary session. Reopening a feature or changing what’s included resets the checks. If your app changes outside the Guide, choose **Start checks over**. The Guide doesn’t inspect the app, send invitations, certify safety or publish anything.

### First trial

After all five checks, choose one verified feature. The invitation starts with its title, so remove anything private before copying. Add the link outside the Guide. Watch someone try the task, then choose **How did it go?** If they needed help, choose where they paused for a concrete next step.

The latest trial’s feature number, outcome and point of difficulty follow the launch checklist’s saving rules. Invitation edits are temporary. Changing results clears the invitation; restarting checks or reopening a feature clears the trial. No messages are sent and no access is changed.

### What should we build next?

If someone needed help or couldn’t finish, choose where they paused. Review the suggested change, why it matters and how to test it. **Add to Build Board** creates one linked task in **To build** and selects it in **Build with me**. The reason and retest stay with the task. Adding it resets the launch checks and trial because the work has changed. Nothing starts an agent.

## Start with Mission Control

Select a workspace. Mission Control shows a recommended action, decisions and results to check, and your three highest-priority chats. Expand the remaining chats to see more. Waiting agents come first, oldest known request first. An agent finishing is a prompt to review, not proof the work passed.

Use **Name your chats** to add a temporary label, or link an open task under **Edit features**. These are your annotations, not evidence of what an agent is doing. Without a label or link, the Guide reports the task as unknown. Chat numbers are local to the Guide, not Orca tab numbers.

If you see **No agent updates yet**, use **Try your first Codex chat** for a practice question, or **Check for agents** if you already started one. Checking only reads status. A quick answer can go straight to **Check results**. If nothing appears, check the original chat and workspace before sending again.

When a chat finishes or a task is ready for review, expand **How do I check the result?** Choose advice, an app change, or an unclear result. The Guide gives you an example or a question to ask yourself in the original chat. It never sends a message or marks work verified for you.

When a chat needs input, open **Help me decide**. Match what you see in the original chat to a choice, a permission request, an error or an unclear message. The Guide offers questions to ask before responding. It cannot see the request or approve it.

## Daily briefing

Expand **Daily briefing** for what you verified today and yesterday, unfinished tasks and reported blockers. Only your own verification counts. Older undated entries stay separate. Reopening a task removes it from the verified list.

Orca restores your checklist when you open the Guide. Checklist history shows the last seven days with edits, not a transcript of agent activity. Refresh status if you leave the panel open overnight.

## Build Board and Product Map

Open **Plan a first version** to start from scratch or edit a study tool, portfolio or daily planner example. Name your project area, one thing someone can do and how to test it. Optionally add a dependent feature and an idea to revisit later. The workspace keeps one unfinished plan unless you’re in temporary or private mode. **Add plan to board** adds the previewed features, links the second to the first in Product Map, saves the test under Pick up later and clears the draft. No agent starts. Existing features stay in place.

Open **Edit features** to add something people should be able to do. Move it through Ideas, To build, Building, Needs a decision, Ready to test and Verified as appropriate. You control progress. **Live** is a separate confirmation after verification, not a deployment action. Reopening clears that confirmation.

Open **Product Map** and choose **Map** on a feature. Group related features under one area (for example, Accounts). Under **Verify before**, choose one prerequisite, such as creating an account before resetting a password. The board shows missing prerequisites until you undo removal or change the link. Map fields are saved with the checklist, not included in handoffs.

Open **Edit features** in a selected workspace. Add up to ten short tasks and optionally link several to one numbered chat. Your checklist prioritizes decisions, then results to check, work in progress and new tasks. Only you can mark a task verified. No task is sent to an agent. If a chat becomes unidentifiable, its link clears without deleting the task.

Autosave keeps tasks, verification dates, up to ten removed tasks, project notes, lesson position and preferences in Orca’s workspace. **Undo removal** restores the last deleted task. **Privacy and saving** lets you start a blank private session or erase the Guide’s workspace data after confirmation. Private edits are discarded on exit. If the Guide shows temporary mode after switching projects, reopen it before adding anything you want to keep. Never enter sensitive information.

Under **Edit features**, open **Pick up later** on a feature to record what you decided and what to check next (160 characters each). Mission Control shows these notes when that feature is the recommended next step. Notes follow the same autosave, private session and undo rules as tasks. They are left out of partner handoffs. Recording a decision never answers an agent or changes the feature status. If the feature needs a decision, choose **Move to Building** when ready.

## Keep project memory between sessions

Open **Build Together → Project memory**. Goals, decisions, responsibilities and open questions resume automatically. **Clear project notes** removes these notes.

These notes are not a shared online document. Check the notes you want in one handoff, review the draft and copy it yourself. Each new handoff starts with no notes selected.

## Build Together: plan a handoff

Choose a shared goal, then assign just the tasks you want to include. If you work on the receipt and your partner works on payment, give both tasks the area **Checkout**. The briefing flags matching area names on unfinished tasks assigned to different people. It ignores capitalization and surrounding spaces. It doesn't check code, so different labels may still overlap.

Agree on a tester and an expected result, such as “One signup sends exactly one confirmation.” Select **Prepare handoff**, review the draft and copy it yourself. Changing the plan clears the draft. Area names, assignments and test plans aren't saved with the checklist. Nothing is sent automatically.

## Start with one model

Open **Walk me through Orca**. Start with **Explain like I’m 8**, **Builder** or **Advanced**. Practice on a signup form: pick a workspace, plan a change, assign one job per chat and check the result. This explanation level affects practice only. New goal messages below follow **Live Mentor → Coaching mode**.

**One model** is the default. New messages ask for a running list of completed work, next steps and decisions. If you have a second model, **Two models** asks for a review handoff instead. These are instructions you can edit before copying. The Guide does not inspect subscriptions or send anything.

In **Name your chats**, give a chat a short task name when Orca provides a unique session ID. Check status and time against the actual chat first. Numbers are local to the Guide and do not identify Orca tabs. Names follow the chat as the list reorders. They are not inferred from transcripts or verified by Orca. They disappear when you switch workspaces, lose access, unload the panel or the session can no longer be uniquely identified.

## Try your first goal

Open the book icon and find **What do you want to do?** Choose a goal to get model guidance, a message you can edit and a way to check the answer.

| Goal | Example |
| --- | --- |
| Plan my week | Fit three deadlines into 12 available hours. |
| Save time on a repetitive task | Turn fictional meeting notes into follow-ups. |
| Turn an idea into a feature | Let people create a profile. |
| Figure out why something broke | Find out why the confirmation screen stays blank. |
| Improve my code | Make the signup form more reliable. |
| Understand a permission request | Ask about consequences before approving. |
| Check work before launch | Walk through signup and sign out. |

For example, choose **Figure out why something broke**. Replace the first sentence with “When I create a profile, I expect a preview but see a blank screen.” Select the message inside the field, copy it and paste it into your agent’s chat. Review before sending. Try the same action with test data after a fix.

Drafts stay in memory. Don't include secrets, personal details or customer data. A successful refresh in the same workspace keeps your edits. Switching goals or workspaces or losing status access clears them. This is advice, not enforcement: review your agent’s permissions separately.

## Install in Orca Desktop 1.4.310 or later

1. Open **Settings → Plugins → Add plugin → From a Git URL…**.
2. Paste `https://github.com/williaminla/founders-guide` and select **Continue**.
3. Confirm the name **Founder’s Guide** and review the two read permissions: workspace information and agent status. If it asks for anything else, stop. Install and enable it.
4. Open a workspace and select the **book** in the right sidebar. Choose **Show full Guide → How do I open an agent?** for agent setup.

Prefer a download? [Download v2.0.0 as a ZIP](https://github.com/williaminla/founders-guide/archive/refs/tags/v2.0.0.zip), extract it, then choose **From a folder…** and select the folder containing **orca-plugin.json**. The sidebar works without a model. Chat coaching uses your existing Codex access.

Upgrading from 0.1.1? Orca identifies the new release as **williaminla.founders-guide**. Install it separately and disable the old **local.founders-guide** in Plugins if you see two books.

## Start a conversation

Before launching, check **Settings → Agents → Agent Permissions**. Choose **Manual** for approval prompts. The Guide is read-only; the agents you launch have their own permissions.

For a message box instead of a terminal, set **Settings → Chat UI → Chat** for your assistant, then use **New Tab (+)** in your project. This changes future launches, not existing chats. See [Orca’s native chat guide](https://orca.dev/docs/agents/native-chat). Pick **Codex**, **Claude Code**, **Gemini**, **Antigravity**, **Grok** or another listed agent. Follow any setup or sign-in prompts. Gemini and Antigravity are separate choices. For a single Grok conversation, no bot is needed.

For a reusable bot, select **Bots → + → New bot → Start from scratch**. Name it, choose **Change** to review the agent and model, and select Grok if available. Review before creating it.

See Orca’s [first session](https://orca.dev/docs/first-session), [supported agents](https://orca.dev/docs/agents/supported) and [Bots](https://orca.dev/docs/bots) guides.

## What this version can tell you

- **Needs input:** Orca reports waiting or blocked. The oldest dated request comes first. Read the original request before deciding. Its contents and consequences are unknown to the Guide.
- **Check results:** Orca reports done. This can include interrupted work. Test results, customer impact and release status are not available.
- **Working:** the last reported state, not a progress estimate. An empty list, a failed read or lost contact is never proof that work stopped.

The selected workspace is checked before and after each list read. Events trigger a new read, not an instruction or a source of user-facing text. The panel shows up to 50 agents. Multiple sessions of the same kind can share a label. Check the time and original conversation to identify them.

Only after **Compare task names** does the Guide compare your chosen board title with an optional assigned task name from Orca. It compares locally on status refresh, uses the board’s own label for the suggestion, and never stores Orca’s task text or adds it to a draft. This does not search chat history or open tabs.

## Privacy and boundaries

Orca supplies context and status metadata. Only a bounded workspace label, known agent names, statuses and times reach the visible briefing. Workspace or terminal identifiers are compared in memory only. Branches, agent titles, agent task text, session IDs and raw errors are not displayed. Workspace records are limited to the autosave categories described above. No worker, analytics, transcript or terminal-content access, provider requests, commands, approvals or project changes. This version has no AI chat.

`briefing.ts` contains the portable decision rules. `orca-status.ts` is the Orca reader. `panel.tsx` renders native Orca controls.

## Optional practice

Open **Founder Quests** below Build Together to choose a built-in exercise. Each of seven paths has two short experiments. Confirm steps yourself, switch paths or undo the last step. Path IDs, progress counts and optional yes/no/unknown observations follow your workspace saving preference. Finishing a quest never verifies a feature.

**Reality Meter** separates the board from self-reported use, return visits, payment or time saved. These are project-wide observations, not analytics. **Founder Superpowers** shows the skills practiced by completing quests.

**Founder Simulator** lets you replay four fictional decisions about return visits, time savings, demos and collaboration. Try different choices and compare trade-offs. Choices are temporary and never affect your board.

Open **Product Map → Living Product Map** to explore six places. Ideas grow in the Garden, planned and active features sit in the Workshop, and previews go to the Lab. Detour collects decisions and dependency problems. Verified features enter the Museum; those you mark live move to Town. Exploring never changes status.

**Founder Council** pairs two of seven written perspectives. Each suggests an experiment. Prepare an optional prompt to copy to your own chat. No model runs, and the Guide never includes project details automatically.

**Your Creation Story** lets you choose up to five current verification milestones and practiced skills, add a before and next step, and edit the resulting text. No screenshots, historical reconstruction, automatic sharing or saved drafts. Changing adventures clears the draft.

## Verify

Run from this folder with the matching Orca CLI:

```text
orca plugin validate .
orca plugin check .
orca plugin test .
```

The checks use fictional data and Orca’s test host. To refresh the optional local development types, run `orca plugin types .` before using TypeScript. No generated files are needed to load the panel.

## Roadmap

- **Now:** Prepare your next message, save a task, and test the result in the mentor walkthrough.
- **Next:** test the first-run instructions with nontechnical builders and improve guidance when status is missing.
- **Exploring:** direct Codex and Claude Code support using the same decision rules, only where status is available without reading conversations. Neither standalone integration ships today.

Independent community project, not an official Orca product. [MIT license](LICENSE) · [Contribute](CONTRIBUTING.md) · [Security and privacy](SECURITY.md)
