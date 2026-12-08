# Encore End-to-End Manual Test Log

The table contains all end-to-end test cases. Ezra Passalacqua manually tested each case.

| User Action | Expected Result | Outcome |
|---|---|---|
| While signed out, go to `/xyz`. | The Sign in page opens. | Pass |
| In guest mode, go to `/xyz`. | The Sign in page opens. | Pass |
| While signed in, go to `/xyz`. | The Sound library opens. | Pass |
| While signed out, go to `/library`, `/parameters`, `/beat`, `/beats`, `/how-to`, and `/profile`. | The Sign in page opens for each address. | Pass |
| In guest mode, reload the Sound library, Parameters page, and beat page. | Your work stays available after each reload. | Pass |
| On the Sign in page, select **Continue as guest**. | The Sound library opens. Recording and My sounds stay restricted, and each restricted action asks you to sign in. | Pass |
| In guest mode, go to `/beats`. | A sign-in message opens. You can go to Sign in or close the message. | Pass |
| In guest mode, go to `/profile`. | The Sign in page opens. | Pass |
| With no selected sound, check the Parameters step. Then select one sound and check it again. | Parameters is disabled with no sound and enabled after you select a sound. | Pass |
| With no selected sound, select **2 Parameters**. | The current page stays open. | Pass |
| Before you generate a beat, select **3 Listen & export**. | The current page stays open. | Pass |
| Go to a beat address with an ID that does not exist. | The My beats page opens. | Pass |
| Go to a beat address for another user's beat. | The My beats page opens. | Pass |
| Sign in and go to `/beat?id={saved-beat-id}` with one of your beat IDs. | The selected beat opens. | Pass |
| Open the app while the service is available. | No service warning is visible. | Pass |
| Open the app while the service is unavailable. | A warning says that the Encore API is unavailable. | Pass |
| In the service warning, select **Retry**. | The button shows `Checking…` and stays disabled during the check. | Pass |
| Make the service available, then select **Retry**. | The warning closes. | Pass |
| While signed out, go to `/login`. | The Encore brand, product message, Google button, guest button, and guest limits are visible. | Pass |
| Select **Continue with Google**. | The button shows `Connecting…`, becomes disabled, and opens Google sign-in. | Pass |
| Start sign-in from steps 1, 2, and 3 in separate tests. Complete sign-in each time. | The app returns to the step where you started sign-in. | Pass |
| Select **Continue as guest**. | The app removes earlier beat selections, enters guest mode, and opens the Sound library. | Pass |
| Sign in with a new account for the first time. | The Welcome to Encore dialog opens once. | Pass |
| Enter guest mode. | The Welcome to Encore dialog opens. | Pass |
| In the Welcome dialog, select **See how Encore works**. | The dialog closes and the How-to page opens. | Pass |
| In the Welcome dialog, select **Create a beat**. | The dialog closes and the Sound library opens. | Pass |
| In the Welcome dialog, select the Close icon. | The dialog closes, and focus returns to the prior control. | Pass |
| In the Welcome dialog, press Escape. | The dialog closes. | Pass |
| In the Welcome dialog, select the area outside the dialog. | The dialog closes. | Pass |
| Press inside the Welcome dialog, move outside it, and release. | The dialog stays open. | Pass |
| Close the first-login Welcome dialog, then reload the app. | The Welcome dialog does not open again for that member. | Pass |
| From another page, select the Encore logo. | The Sound library opens. | Pass |
| Select **Create a beat** in the header. | The Sound library opens. | Pass |
| Sign in as a member. | The My beats link is visible. | Pass |
| Enter guest mode. | The My beats link is visible, and selecting it asks you to sign in. | Pass |
| Select **How-to**. | The How-to page opens, and its link shows as active. | Pass |
| Select **Profile**. | The Profile page opens, and its link shows as active. | Pass |
| In guest mode, select **Sign in**. | The Sign in page opens. | Pass |
| Move the pointer over each header link. | Each available link shows its hover style. | Pass |
| Open the Sound library, Parameters page, and beat page. | The Sounds, Parameters, and Listen & export steps are visible on each page. | Pass |
| Open My beats, How-to, and Profile. | The creation steps are not visible on these pages. | Pass |
| Open each page in the creation process. | The current step is highlighted. Completed steps are also highlighted. | Pass |
| Open the Sound library with no selected sound. | Parameters is disabled and tells you to select at least one sound. | Pass |
| Continue with a sound that has not been classified. | Parameters shows `Classifying…` and cannot be selected during classification. | Pass |
| Select classified sounds, then select **Parameters**. | The Parameters page opens. | Pass |
| Before you generate a beat, check **Listen & export**. | Listen & export is disabled. | Pass |
| Generate a beat, then select **Listen & export**. | The generated beat opens. | Pass |
| Move the pointer over enabled and disabled creation steps. | Disabled steps stay disabled. Enabled steps do not change on hover. | Pass |
| Move the pointer over the information icon beside a page title, then move away. | The page description opens and then closes. | Pass |
| Sign in and open the Sound library. | My sounds is selected. The private and community sound totals appear. | Pass |
| Enter guest mode and open the Sound library. | Community is selected, and the guest-mode label is visible. | Pass |
| Open the library while the profile or sounds cannot load. | An error appears, and the available controls still work. | Pass |
| As a member, select **My sounds**. | Your sounds appear, and My sounds is selected. | Pass |
| Select **Community**. | Public sounds appear, and Community is selected. | Pass |
| Focus a library tab and press Right Arrow. | Focus and selection move to the other tab. | Pass |
| Focus a library tab and press Left Arrow. | Focus and selection move to the other tab. | Pass |
| As a guest, select **My sounds**. | A sign-in message opens. | Pass |
| Enter a complete sound name in Search. | Only matching sounds in the selected tab appear. | Pass |
| Enter part of a sound name with different uppercase or lowercase letters. | Matching sounds appear. Search ignores letter case. | Pass |
| Enter text that does not match a sound. | No sound cards appear. | Pass |
| Remove all text from Search. | All sounds in the selected tab appear. | Pass |
| View a community sound. | Its name, creator, waveform, Preview, Flag, and Add to beat controls are visible. | Pass |
| View one of your private sounds. | Its name, Private label, Delete, Preview, Make public, and Add to beat controls are visible. | Pass |
| View one of your public sounds. | Its creator, Delete, Preview, Make private, and Add to beat controls are visible. | Pass |
| Preview a sound that has no saved end point. | The sound plays from its saved start point to its natural end. | Pass |
| Preview a trimmed sound. | The sound starts and stops at its saved trim points. | Pass |
| Select **Add to beat** on a sound. | The card shows as selected, the button shows `Added`, and the sound appears in Selected sounds. | Pass |
| Add four different sounds. | All four sounds appear in selection order. | Pass |
| After you select four sounds, check Add to beat on another sound. | The button is disabled, and only four sounds stay selected. | Pass |
| Select **Added** on a selected sound. | The sound and its assigned category are removed from the beat. | Pass |
| In Selected sounds, select Remove for a sound. | The sound is removed from the card selection and the list. | Pass |
| Add multiple sounds. | Each sound shows its name and a number that starts at `01` and follows selection order. | Pass |
| Remove all selected sounds. | The button says `Select a sound to continue` and is disabled. | Pass |
| Select sounds, then reload the same browser tab. | Up to four valid selections return after the reload. | Pass |
| Generate a beat, return to the library, and change the sound selection. | Listen & export no longer opens the earlier beat. | Pass |
| Select a new sound, then select **Continue to parameters**. | The button shows `Classifying sounds…`. After classification, Parameters opens. | Pass |
| Continue to Parameters while sound classification is unavailable. | The library stays open and shows an error. | Pass |
| Return to the library without changing the selected sounds, then continue again. | Parameters opens without another classification delay. | Pass |
| As a member, select the name of one of your sounds. | A focused text field shows the current name. | Pass |
| Enter a new nonblank sound name and press Enter. | The new name appears in each library view where the sound is shown. | Pass |
| Enter a new nonblank sound name, then move focus away. | The new name is saved. | Pass |
| Change a sound name, then press Escape. | Editing closes, and the prior name stays. | Pass |
| Delete the full sound name, then press Enter. | Editing closes, and the prior name stays. | Pass |
| Open sound-name editing and press Enter without a change. | Editing closes, and the name stays unchanged. | Pass |
| Enter 100 characters in a sound name, then try to enter one more. | The field accepts no more than 100 characters. | Pass |
| Select **Make public** on one of your private sounds. | The sound becomes public. | Pass |
| Select **Make private** on one of your public sounds. | The sound becomes private. | Pass |
| Change a sound between public and private. | The visibility button is disabled while the change is in progress. | Pass |
| Select **Delete** on one of your sounds. | A confirmation dialog shows the sound name. | Pass |
| In the sound deletion dialog, select Cancel, Close, Escape, or the area outside the dialog. | The dialog closes, and the sound stays. | Pass |
| In the sound deletion dialog, select **Delete sound**. | The sound is removed from My sounds, Community, and Selected sounds where applicable. | Pass |
| Select **Delete sound** and keep the deletion in progress. | Delete sound stays disabled until deletion finishes. | Pass |
| As a guest, select **Flag** on a community sound. | A message explains that you must sign in to report a sound. | Pass |
| As a member, select **Flag** on a community sound. | The Flag sample dialog shows the sound name and a reason list. | Pass |
| Select **Flag sample** without selecting a reason. | A message tells you to select a reason. | Pass |
| After the reason message appears, select a reason. | The reason message closes. | Pass |
| In separate tests, report Inappropriate content, Copyright concern, and Spam or misleading. | The dialog closes after each report. | Pass |
| Complete a sound report. | The sound card shows `Flagged`, and Flag is disabled. | Pass |
| In a guest sign-in message, select **Not now**. | The message closes, and the current page stays open. | Pass |
| In a guest sign-in message, select **Go to sign in**. | The Sign in page opens. After sign-in, you can return to the page where you started. | Pass |
| As a guest, select **Record a sound**. | A message explains that you must sign in to record. | Pass |
| As a member, select **Record a sound**. | The Record sound dialog opens and is ready to record. | Pass |
| Select the microphone button. | The dialog asks for microphone access and shows a waiting message. | Pass |
| Allow microphone access. | A visible three-second countdown starts. Countdown tones play when sound output is available. | Pass |
| Watch the countdown. | The values 3, 2, and 1 appear before recording starts. | Pass |
| Wait until the countdown finishes. | Recording starts, shows its status, and stops after 1.5 seconds. | Pass |
| Finish a recording that contains audio. | The name, waveform, trim controls, trim times, saved length, preview, Try again, Save sound, and Cancel are visible. | Pass |
| Deny microphone access. | The dialog tells you to allow microphone access in browser settings. | Pass |
| After recording, select **Try again**. | The dialog returns to the ready state and removes the earlier recording. | Pass |
| Enter a recording name. | The field accepts the name and limits it to 80 characters. | Pass |
| Clear the recording name, then select **Save sound**. | A message asks for a name, and the recording review stays open. | Pass |
| Drag the start trim handle to the right. | The start time changes and stays at least approximately 0.05 seconds before the stop time. | Pass |
| Drag the stop trim handle to the left. | The stop time changes and stays at least approximately 0.05 seconds after the start time. | Pass |
| Select **Preview selection**. | Only the selected section plays, and the button changes to `Pause preview`. | Pass |
| Select **Pause preview**. | Playback pauses, and the button changes to `Preview selection`. | Pass |
| Let the preview reach the selected stop time. | Playback stops at that time. | Pass |
| Keep the full recording selected, then select **Save sound**. | A saving message appears. The dialog closes, and the recording appears in My sounds. | Pass |
| Trim the recording, then select **Save sound**. | Only the selected section is saved, and the sound appears in My sounds. | Pass |
| Before recording starts, select **Cancel**. | The dialog closes. | Pass |
| During the countdown, select **Cancel**. | The dialog closes, the countdown stops, and microphone use stops. | Pass |
| During recording, select **Cancel**. | The dialog closes, recording stops, and microphone use stops. | Pass |
| Close the recorder with Close, Escape, or the area outside the dialog. | The dialog closes, and microphone use and recording stop. | Pass |
| Open Parameters after the sounds are classified. | The name is blank, tempo is 120 BPM, duration is 10 seconds, and style is Electronic. | Pass |
| Change each beat setting. | The summary shows the current name, sound total, tempo, duration, and style. | Pass |
| Try to generate a beat with fewer than two sounds classified as Percussion. | A message asks you to select two percussion sounds. | Pass |
| In separate tests, use only one Percussion sound or use two or more Percussion sounds. Try to generate a beat. | The percussion message does not appear. | Pass |
| Leave the beat name blank. | The summary shows `Untitled beat`, and the generated beat uses that default name. | Pass |
| Enter a beat name with spaces before or after it. | The summary shows the name without outer spaces, and the field accepts no more than 100 characters. | Pass |
| Move Tempo across its full range. | The value changes from 60 through 200 BPM and matches the selected position. | Pass |
| Move Beat duration across its full range. | The value changes from 1 through 30 seconds and matches the selected position. | Pass |
| Select each music style. | The selected style appears in the field and summary. | Pass |
| Open the Style list. | Classical, Popular, Jazz, Folk, Electronic, Soundtrack, World, Religious, and Unknown are available. | Pass |
| Check Sound categories. | One category field appears for each selected sound. | Pass |
| Open a sound category list. | Percussion, Rhythmic, Melodic, Ambient, and Transition are available. | Pass |
| Change a sound category. | The new category stays selected. | Pass |
| Select **Back to sounds**. | The Sound library opens and keeps your selected sounds. | Pass |
| Select **Generate beat**. | The button shows `Generating…`, becomes disabled, and then opens the new beat. | Pass |
| Open a beat that is still processing. | The page shows `Building your beat…` and animated progress graphics. | Pass |
| Generate a beat as a guest, sign in, and open that beat. | The beat stays available under your signed-in account. | Pass |
| On the beat page, select **Parameters**. | Parameters opens with your selected sounds and categories. | Pass |
| On a completed beat, select Play. | Audio plays, and the button changes to Pause. | Pass |
| Select Pause. | Audio pauses, and the button changes to Play. | Pass |
| Move the playback-position control. | Playback moves to the selected time. The elapsed time and waveform progress also move. | Pass |
| Let the beat play. | The elapsed time and played part of the waveform update during playback. | Pass |
| Let playback reach the end. | Playback stops, and the button changes to Play. | Pass |
| Select the beat name. | A focused text field shows the current name. | Pass |
| Enter a new nonblank beat name, then press Enter or move focus away. | The new name is saved and shown. | Pass |
| While editing a beat name, press Escape. | Editing closes, and the prior name stays. | Pass |
| Submit a blank or unchanged beat name. | Editing closes, and the name stays unchanged. | Pass |
| As a member, select **Download WAV** on a completed beat. | The WAV download starts. | Pass |
| As a guest, select **Sign in to export**. | A message explains that you need an account to export. | Pass |
| As a member, open My beats. | `Loading your beats…` appears until your list is ready. | Pass |
| Open My beats when you have no saved beats. | `You have not created any beats yet.` appears. | Pass |
| View a saved beat. | Its status, name, local date and time, tempo, genre, and duration are visible. | Pass |
| View a beat that is still processing. | The beat shows `processing`, and Download WAV is not visible. | Pass |
| View a completed beat. | Open beat and Download WAV are visible. | Pass |
| Select **Open beat** or **View progress**. | The selected beat opens. | Pass |
| Select **Download WAV** in My beats. | The button shows `Preparing…`, becomes disabled, and starts the download. | Pass |
| Select **Delete** on a beat. | A dialog shows the beat name and warns that its audio will be permanently deleted. | Pass |
| In the beat deletion dialog, select Cancel, Close, Escape, or the area outside the dialog. | The dialog closes, and the beat stays. | Pass |
| In the beat deletion dialog, select **Delete beat**. | The button shows `Deleting…`, and the beat disappears after deletion. | Pass |
| Delete the beat that is currently open in Listen & export. | The beat disappears, and Listen & export no longer opens it. | Pass |
| Open How-to. | Three numbered steps explain sound selection, settings, generation, playback, and member download. | Pass |
| On How-to, select **Create a beat**. | The Sound library opens. | Pass |
| As a member, open Profile. | Your saved username and read-only Google email are visible. | Pass |
| Enter a new username. | The field shows the new text. | Pass |
| Clear the username. | Save changes is disabled. | Pass |
| Enter a nonblank username, then select **Save changes**. | The button shows `Saving…`, becomes disabled, and saves the name without outer spaces. | Pass |
| Try to edit the email address. | The email cannot be changed. | Pass |
| Select **Sign out**. | The button shows `Signing out…`. The Sign in page opens, and your prior session work is cleared. | Pass |
| Select sounds and categories, then reload the same browser tab. | Your selected sounds and categories return. | Pass |
| Generate a beat as a guest, then reload the same browser tab. | The same beat opens again. | Pass |
| Use a wide screen and check every page. | All content is visible, aligned, and usable. Nothing overlaps or is cut off. | Pass |
| Use a vertical mobile screen and check every page. | All content is visible, aligned, and usable. Nothing overlaps or is cut off. | Pass |
| Use a square screen and check every page. | All content is visible, aligned, and usable. Nothing overlaps or is cut off. | Pass |

