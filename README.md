# Settle Classroom 0.6.0

CRIT Studio · Created by Kamalanarayanan

Settle makes 2D layers fall, bounce and collide in After Effects. Preview the motion in the panel, then bake it to ordinary Position and Rotation keyframes. Free and open source, under the MIT licence. It works offline.

**[Download Settle 0.6.0](https://github.com/Kamalanarayanan/Settle-After-Effects/raw/main/dist/Settle-0.6.0.zip)**

It needs After Effects CC 2019 or later. In After Effects, the panel is called **Settle Classroom**. To install it, see [Installation and rollback](#installation-and-rollback). To try it without After Effects, open **Practice.html** in a web browser.

## The 2027 workspace

- Use **Guide → Appearance** to follow After Effects or override its theme with Darkest, Dark or Light. Practice opens in dark gray by default. The installed CEP panel reads the background and type settings that AE exposes. The exact accent, icon and text rendering can differ from native controls.
- Drag a blue number left or right to adjust it. Hold Shift for larger steps. Click to type, press Enter to commit, or Escape to cancel. A slider with 50% displayed accepts 50.
- Use the time ruler, first and last frame buttons or single-frame steps. The clock is relative to your simulation start and uses nominal frame numbering. The display is not drop-frame timecode.
- Click a layer name to edit it. The colored bar shows the preview span. Dark leading sections indicate delay and diamonds indicate detected impacts. Click a diamond to jump to that frame. Close Edit bounds before seeking via layer rows. Expand Contacts to jump to the first touch of a pair.
- Click the Preview heading to collapse the viewer. In a narrow dock, scroll inside the properties area to reach more controls. Widen to 760 px to place the inspector beside the viewer. In a short panel the full page scrolls. Use the Guide for exercises, version and credits.

## First five minutes

1. Open **Practice.html** in a desktop browser or choose **Guide → Surface lab → Create editable AE comp** in the panel. Both balls start with the same settings.
2. Click **Preview**. Expand Contacts and click a contact below the preview to pause on the frame where those two shapes first touch.
3. Select **Crash mat** from Scene layers. Confirm **Fixed**, choose **Trampoline** and in AE click **Update Crash mat**. Preview again. Layer names in the timeline stay unchanged when presets change.
4. Select a ball, open **Edit bounds** and drag the blue corner inward. Drag the middle to shift the collision shape. In a small panel, use the chevron to collapse the scene rows for extra space. Use Width, Height and Offset for precise edits. **Fit artwork** clears the adjustments. The artwork itself stays unchanged.
5. Click **Update** and preview. **Bake → Bake to keyframes** opens a duplicate at the first frame by default. Press Space in the timeline. To revise, return to the source comp, edit its scene row, update, preview and bake another take.

Practice mode updates immediately and keeps edits until you reset the example. It cannot write to AE or sample AE keys. Save preset stores a reusable recipe locally where browser storage is available. Project-specific targets are omitted. Choose them again after loading a recipe.

## Your own composition

- Use visible, unlocked, unparented 2D art covering a common work area. Start with 3–5 seconds. Select the artwork, choose **Move**, pick a preset and collider, then **Apply**. Select your floor or wall and repeat with **Fixed**. Choose **Follow AE** for a keyed platform.
- Click a scene row or its shape to reload settings. Apply or Update writes layer comments. Refresh discards pending edits. After an external change, use Refresh before editing. Avoid applying a shared preset to multiple layers if you want to keep their individual values.
- A word moves as one piece per text layer. Use **Guide → Type drop** for four independent text layers. The preview shows simplified collision shapes and names. The final comp uses your original artwork.
- Choose Box, Circle or Mask hull independently of the preset. Circle uses the shorter side. Mask hull uses the first closed mask at the start and fills indentations. A mask needs at least three non-collinear points. Width and height are percentages. Offsets follow the layer's rotated local axes in scaled pixels.
- Under **World**, choose gravity, wind, precision and edges. Choose Custom to enable each edge independently. A comp edge can catch the object before a floor that sits outside the composition. World settings are session controls.
- **Keep take** saves a temporary outline to compare after the next preview. **Next hit** steps through stronger impacts. Contact buttons include light touches and sensor crossings too. A layer hit marker can be used to time a sound. Existing markers at the same time are preserved.
- **Bake** changes Move layers only. Every frame is the most literal result. Light and Sparse retain impacts and reduce keys. With duplicate disabled, keys in the simulation range are replaced and transitions outside it may change. Undo once after an unwanted bake. Baking is a snapshot. Changing settings never rewrites a previously baked take automatically.

## Connecting layers

| Goal | Setup |
| --- | --- |
| Ball lands on a surface | Use Move and Fixed. Leave Free and Everyone selected. Bodies must meet in space and time. |
| Isolate two pairs | Set both members of one pair to A and both members of the other to B. Everyone interacts with each group. |
| A hanging object follows a support | Apply a role to the support first. On the moving layer select Rigid tether or Spring, then Connect to the support. The starting distance sets the rest length. |
| An impact releases a different object | Use Touch to release. A ball crosses a Cue sensor. The waiting object's connection is Release on hit, targeting that sensor. Its delay begins at contact. The waiting object is solid until released. |
| A ball jumps to another location | Choose a fixed Cue sensor as exit. On a second fixed layer choose Portal under Response and select the exit. Velocity is retained. Use clear space at the destination. |
| Water or wind | Use a fixed rectangle with Water tank or a fan. Zones are pass-through. Lift above 100% with downward gravity can float an object. Drag, depth and lift approximate the effect. |
| Adjust a surface | Surface influence controls how much the fixed surface sets the initial bounce and grip. Set it high for a mat. For sustained braking use Brake. Positive belt speed follows local right. |

The platform, sensor and pin layers remain visible AE artwork. The lines between connected shapes are preview aids. For visible string, draw and animate a path in AE. Newer AE versions use layer IDs. On older versions, reconnect after reordering layers. Reconnect missing targets after importing comps between projects.

## Installation and rollback

Save work and quit After Effects. Extract the whole ZIP, then run **install-mac.command** on Mac or **install-windows.bat** on Windows. Keep the ZXP and installer files together. On Windows the batch file uses the included PowerShell script.

The installer verifies the package, then moves earlier per-user copies of Settle and Settle Classroom out of the active CEP extensions folder. It identifies them by their Adobe bundle IDs, including renamed installations. It keeps a rollback backup under the CEP folder. Other extensions, source folders, projects, linked folders and system-wide installations are left alone. Installing the ZXP directly skips this migration.

- If macOS blocks the installer, open **System Settings → Privacy & Security** and choose **Open Anyway**.
- On Mac the CEP folder is `~/Library/Application Support/Adobe/CEP`.
- On Windows it is `%APPDATA%\Adobe\CEP`.
- Reopen AE and choose **Window → Extensions → Settle Classroom**.
- If the upgrade fails during replacement, the installer attempts to restore the previous panels. To roll back later, quit AE, move `extensions/settle-classroom` outside the extensions folder and move the preferred previous panel from the printed `settle-backup.*` directory into `extensions`.

- This is a self-signed development build, verified offline without a timestamp. Its certificate expires 14 December 2028. Lab administrators should review before deployment. Neither installer changes extension security settings.

## Engineering notes

Settle uses bundled Matter.js 0.20.0. Source and licenses are included. Run npm test in this directory with a recent Node.js. Rebuild and re-sign the ZXP after source changes. Update the expected SHA-256 in both installers after re-signing.

A full preview is synchronous and limited to 3,600 frames and 120,000 layer-frame samples. Fast bodies can miss thin obstacles. Increase precision. Precompose changing scale, anchors, parenting or text geometry. Animated contours, holes, exact glyph outlines, articulated meshes and fluid simulation are outside this version. Position expressions, Rotation expressions and separated Position on moving layers block baking.

The 0.6.0 checks cover mocked AE host calls, the physics engine, all 72 presets, eight practice examples, browser interactions and a simulated CEP bridge using recorded AE data. The Mac upgrade and signature were tested in an isolated folder. On 27 December 2026 the eight practice scenes were also created, simulated and baked in After Effects 2027 on a Mac, and Preview, Bake and Undo were checked in the panel. This release has not been verified on Windows or in earlier versions of After Effects.
