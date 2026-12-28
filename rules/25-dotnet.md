## .NET

- **Build before claiming a change works.** Use the repository's own build script when it exists (for example `build.ps1`), otherwise MSBuild on the `.sln` with `/restore`.
- **Check the target framework first.** `.NET Framework` projects (`net4x`) do not support SDK-only APIs or language features. Read `TargetFramework` before adding a dependency or an API.
- **`.editorconfig` is the only formatting source.** Do not reformat unrelated files; the diff must contain only the real change.
- **New logic gets a test** in a `*.Tests` project. Do not add test code to production projects.
- **Hand-written config is edited on purpose.** `App.config`, `*.csproj` and `*.props` are never regenerated; change them with a reason in the commit.
- **Build outputs stay out of git.** `bin/`, `obj/` and restored `packages/` belong in `.gitignore`.
