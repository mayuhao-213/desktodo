---
name: desktodo
description: Read and manage the user's local DeskTodo tasks, or open their shared todo panel. Use when the user refers to DeskTodo or an existing DeskTodo task list.
---

Use the installed DeskTodo MCP tools. `todo_open` provides a panel in hosts supporting MCP Apps; other hosts can use the same task tools without a panel or Electron.

Read with `todo_list` or `todo_get`. Add with `todo_create`. For `todo_update` or `todo_remove`, use the task's current `id` and `revision` as `expectedRevision`.

Create a unique `operationId` for each intended mutation. If a response is lost, retry the identical arguments and operationId; do not generate a second create request. On `CONFLICT`, reread the task and reconcile with the user's requested change before issuing a new operation. Preserve unrelated edits.

Recording a task does not execute it. If the user asks you to do the work, use your available tools within that request and mark it complete only when you have evidence of completion. DeskTodo does not supply a background worker or scheduler.

The default profile is shared with the desktop app on the same machine. A configured `--data-dir` selects a separate profile. Different machines do not synchronize automatically. If tools are missing, explain that the local runtime must be installed and connected; never claim a task was saved without a successful tool result.

Do not claim to install native pet buttons. Pet entry points and plugin import are controlled by the host. Offer `todo_open` where supported, or the tool/CLI interface documented in the package README.
