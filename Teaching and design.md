# Teaching a bounce with Settle

## A 15-minute exercise

| Time | What students do | Question to ask |
| --- | --- | --- |
| 0–3 min | Open Type drop in Practice or create the DROP comp from Guide. Pause before the first collision. | Which letter should touch first? What makes you think so? |
| 3–6 min | Keep the take. Change D’s bounce alone. Apply in AE, preview and use Next hit. | Which part of the motion stayed the same before contact? |
| 6–9 min | Switch to Material test in Practice. Compare Rubber and Metal. Then set matching gravity multipliers and drag on two objects of different density. | What affects free fall? What changes when the objects collide with each other? |
| 9–12 min | In AE bake to a duplicate, then open it. Align a sound to a hit marker and audition it a frame early and a frame late. | Which version feels heavier? |
| 12–15 min | Compare Every frame with Light by baking two copies from the source. Step through contact at quarter speed. | How many keys did you save? Where would you look for lost motion? |

For an extension, draw a thin rectangle and animate its Position. Apply Follow AE and throw a circle at it. Ask students to change the timing of the rectangle to redirect the ball. In the Pendulum exercise, compare a rigid tether with a spring using the same pin.

**Assessment** — Submit a four-second shot, the editable comp and one sentence explaining the effect of a single changed setting. Look for intentional timing, credible contact, a readable title and a deliberate sound cue.

## Research and design choices

The supplied Newton 4 document served as a feature inventory. The decisions below use the existing Settle codebase. The prices, host-version claims and installation instructions in the reference are irrelevant to this build.

| Reference or observation | Settle decision |
| --- | --- |
| The [Newton user guide](https://www.motionboutique.com/files/newton4/) covers body types, wall controls, joints, scene snapshots and applying results. | Keep Move, Fixed and Follow AE visible. Offer a fixed pin with two behaviours. A tether can also connect two bodies. One saved take can be scrubbed over the new result. |
| [Motion Boutique’s text exercise](https://www.motionboutique.com/learn/physics-based-text-animation-organic-gradients) and [Adobe’s text animation guide](https://helpx.adobe.com/after-effects/using/animating-text.html) provide different routes to moving type. | Generate independent native letters for the lesson. Keep normal text layers intact so students can still change the wording. |
| [PhET Collision Lab](https://phet.colorado.edu/en/simulations/collision-lab) makes elasticity a subject for experimentation. | Let students change one control, compare the resulting path and inspect the frame of impact. Material presets change multiple values, so they are a starting point for discussion. |
| [Matter engine events](https://brm.io/matter-js/docs/classes/Engine.html) and [AE layer markers](https://helpx.adobe.com/after-effects/using/layer-markers-composition-markers.html) connect contact timing to editorial work. | Record collision starts with at least 0.8 units of relative normal speed in the solver, then suppress repeats per layer for about 90 ms. A two-layer collision can create two markers. Gentle contacts may produce none. |
| [Matter constraints](https://brm.io/matter-js/docs/classes/Constraint.html) support fixed world attachments. [Matter body construction](https://brm.io/matter-js/docs/classes/Bodies.html) describes the convex hull fallback for concave geometry. | Show the tether and hull directly. The sample mask is transformed into scaled anchor space and the centroid is converted back to AE Position after simulation. |
| The scripting guide documents [comp duplication](https://ae-scripting.docsforadobe.dev/item/compitem/#compitemduplicate), [layer IDs](https://ae-scripting.docsforadobe.dev/layer/layer/#layerid) and [batch key writing](https://ae-scripting.docsforadobe.dev/property/property/#propertysetvaluesattimes). | Recheck the scene, including IDs where available. Default to a new comp, keep impact samples during simplification and write both tracks on matching frames. |
| [Adobe’s keyframe guide](https://helpx.adobe.com/after-effects/using/setting-selecting-deleting-keyframes.html) and [School of Motion’s walkthrough](https://www.schoolofmotion.com/blog/how-to-set-keyframes-after-effects) give learners a timeline vocabulary. | Let learners inspect ordinary keys and compare temporal spacing after bake. Reduction error is measured on sampled anchor positions and angles. The edge of a long rotating layer can travel farther than the anchor tolerance. |

## What changed in the code

The previous host evaluated layer comments as script, discarded scale signs for mirrored anchors and linearised every transform key, even outside the bake. The new host parses settings as data, uses signed offsets, and restricts interpolation changes to the bake interval. It validates targets before writing. The solver removes the extra out-point sample and respects fixed rotation even when an initial spin was supplied.

## Video review and lesson extensions

The 53-second reference is a motion showcase. The following choices are original exercises inspired by the visuals. The clip does not specify numerical values or an inspector design.

| Video time | Observation | Exercise |
| --- | --- | --- |
| 0:11–0:13 | Letters meet a waterline | Float tank. Compare 65% with 180% lift. |
| 0:16–0:21 | Linked letters show different joint ideas | Linked letters. Compare a rigid distance constraint with a spring. The AE exercise uses a circular pin and two shapes named A and B. |
| 0:23–0:26 | Contact activates another element | Touch to release. Move the sensor, then measure the change in first contact. |
| 0:29–0:31 | Balls move between gateways | Portal pair. Change the exit position in AE. |
| 0:33–0:35 | Lamp pivots | Pendulum. Change the attachment from a world pin to an animated support. |
| 0:38–0:42 | Examples and pinball | Surface lab. Compare a crash mat, trampoline and powered bumper. |

## Why materials needed separate controls

[Matter.Body](https://brm.io/matter-js/docs/classes/Body.html) combines the larger restitution and the smaller friction for a pair. That makes a rubber ball on a soft floor tricky to teach. Settle blends the initial contact response toward the fixed material using Surface influence. Brake and Conveyor apply extra response during ongoing contact. [Matter collision filtering](https://brm.io/matter-js/docs/files/src_collision_Detector.js.html) lets students isolate interaction groups without connecting every pair manually.

[The constraint implementation](https://brm.io/matter-js/docs/files/src_constraint_Constraint.js.html) supports body endpoints. This makes the same controls useful for a moving anchor or a fixed point. A rigid tether maintains distance and permits rotation. It does not weld two bodies. [Blender’s collision settings](https://docs.blender.org/manual/en/4.0/physics/rigid_body/properties/collisions.html) offer another useful teaching reference for explaining why a simplified collision shape can differ from artwork.

## Further development

Priorities for a later class trial are automatic glyph separation with correct shaping, concave paths, long-preview cancellation, more joint types and a visual overlay for pre-existing overlaps. A fluid solver, wheel rig, piston and deformable blob are not included.

## 0.6.0 interface references

- [Adobe’s appearance preferences](https://helpx.adobe.com/after-effects/desktop/get-started/preferences-and-settings/preferences.html) describe Darkest, Dark and Light. Guide → Appearance lets students use the host theme or override it.
- [Adobe CEP theme guidance](https://github.com/Adobe-CEP/CEP-Resources/blob/master/UXP-Migration-Guide/README.md) describes the skin information and theme-change event. Settle uses both to update its colors and font where supported.
- [Adobe’s Properties panel](https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/animate-using-the-properties-panel/properties-panel.html) groups controls based on the active selection. Settle keeps the selected layer, role, collider and preset near the top.
- [Adobe’s general interface reference](https://helpx.adobe.com/after-effects/desktop/get-started/get-familiar-with-the-interface/general-user-interface-items.html) informed the adjustable numeric fields. The blue fields accept text or a horizontal drag. The controls belong to a CEP panel. They edit the simulation and do not add native Effect Controls properties.
