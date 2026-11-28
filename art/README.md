# Protagonist source art

`centaur-protagonist.fbx` is an FBX file of the humanoid centaur protagonist of Escape Berghain: a human upper body on a horse lower body.

This folder is source art. The game loads runtime models as `.glb` from `public/models/` through `placeModel()`. Vite copies everything in `public/` into the production build, so these FBX files stay here and are not bundled or copied by the web build.

`assets/` at the repo root is gitignored, so it cannot hold a committed source file. This repository does not use Git LFS. The FBX is over GitHub's 50 MB warning and under the 100 MB hard limit, stored as a normal git blob.
