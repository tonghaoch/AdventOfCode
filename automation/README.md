# AoC + Pi 自动化（JavaScript）

使用 Node.js 24.11+、Pi SDK 和已有的 Pi 认证。项目默认模型固定为 **GitHub Copilot / GPT-6.2 Astra / high**，配置在 `automation/settings.js`；不可用时停止，不自动换模型，也不修改全局 Pi 设置。既有 Go 解法保持不变，新解法使用 JavaScript ESM。

> AoC 官方不建议用 AI 解题；本工具面向往年题目的 agent 自动化实验。遵守私人排行榜规则，不公开题面、个人 input。参见 https://adventofcode.com/about 。

## 安装与凭据

```sh
npm ci --ignore-scripts
npm test
node automation/pi-worker.js --check  # 仅初始化 SDK，不发送模型请求
npm run aoc -- --help
```

先确认本机 Pi 已配置 GitHub Copilot 认证（如在 `pi` 中登录），且能访问 `gpt-6.2-astra`。SDK 显式使用项目默认模型和 `high`；不会加载项目/用户扩展、skills 或 shell 工具。

在浏览器登录 AoC 后，将 Cookie 中 `session` 的**值**设置到本机环境变量。不需要把 GitHub 密码交给工具。不要把 cookie 粘贴到聊天、源码或命令历史；建议通过本机秘密管理器注入进程环境。必需变量：

| 变量 | 含义 |
| --- | --- |
| `AOC_SESSION` | AoC session cookie 值，不含 `session=` |
| `AOC_USER_AGENT` | 工具标识及联系信息，例如 `github.com/MichaelCTH/AdventOfCode (contact: YOUR_EMAIL)` |

本工具**不自动读取 `.env`**，不保存 cookie。会从 Pi 子进程的环境中剔除 `AOC_*`。更换 cookie 会使用新的缓存命名空间，避免不同账号串用 input/答案。

## 使用

```sh
# 下载题目、让 Pi 生成解法并本地验证；不向 AoC 提交
npm run aoc -- solve --year 2024 --day 12

# 重新验证缓存候选，再真实提交；全部完成后提交指定文件到本地 Git
npm run aoc -- solve --year 2024 --day 12 --submit --commit

# 串行访问该年已开放题目；跳过已通过部分，恢复未收尾的本地解法
npm run aoc -- solve --year 2024 --pending --submit --commit

# 显式调整每部分累计尝试次数和单次 Pi 超时
npm run aoc -- solve --year 2024 --day 12 --attempts 5 --timeout 900
```

- `--submit` 代表授权真实提交答案；未指定时停在本地验证，不会尝试提交。
- `--commit` 需要 `--submit`，且开始时 Git 工作区必须干净。**不会自动 commit 自动化程序本身**，也不执行 push。先自行检查并提交这套工具后，再使用此选项。
- 没有 `--commit` 时，若网站已经确认当天全部完成，会将生成文件复制到题目目录，但不创建 commit。
- 默认每部分累计最多 3 次 Pi 调用，每次最多 600 秒；本地测试和解法各最多 30 秒。每年批处理遇到首个失败即停止。
- 默认不自动等待错误答案冷却：保存账号级冷却截止时间后退出，稍后执行相同命令即可继续；切换日期也不会绕过该冷却。
- 最后一题可能有“领取最终星星”等特殊交互，第一版会暂停并要求手动完成，不猜测提交内容。

## 数据与解法契约

```text
.aoc/
  run.lock
  <cookie-hash>/<year>/<day>/
    input.txt
    puzzle.json
    state.json
    work/                 # 本地候选解法与测试
<year>/DayXX/
  solution.js             # export function solve(input, part)
  solution.test.js        # node:test，原创小数据测试
  README.md               # 原创思路、复杂度、题目链接
```

`solve(input, part)` 可返回字符串、BigInt 或安全整数，也可以是异步函数。不得读文件、访问网络或依赖第三方包。调度器通过 stdin 提供真实 input；解题模型只拿题面、之前的代码和失败反馈，不需要个人 input。超过安全整数范围应使用 BigInt，输出不带 `n`。

Pi 返回结构化 JSON，调度器仅接受三个固定产物，不允许模型选择写入路径。测试需使用原创、可手工验证的小数据。生成文件只在全部完成且最终回归通过后发布；已有不同内容的同名 JS/README 文件不会被覆盖。

本地运行已发布解法示例（替换实际 input 路径）：

```sh
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {solve} from './2024/Day12/solution.js'; console.log(String(await solve(readFileSync('LOCAL_INPUT_PATH','utf8'),1)))"
node --test 2024/Day12/solution.test.js
```

## 网络故障诊断（不提交答案）

如果出现 `fetch failed`，请先不要删除 `.aoc` 或重复提交。在已经设置 `AOC_SESSION` 和 `AOC_USER_AGENT` 的同一个终端运行：

```sh
npm run aoc -- doctor --year 2025 --day 1
```

`doctor` 只读取一次登录后的题目页面，并读取本地状态。它不调用模型、不下载 input、不提交答案、不修改状态、不操作 Git；输出不含 cookie、题目答案或解法。工作区有未提交代码也可以运行。

- `authenticatedGet: "ok"`：本次带登录态的 GET 成功。
- `onlineAcceptedParts`：网站已确认通过的部分。
- `pendingSubmission: true`：之前的 POST 结果尚未确认。
- `RESUME`：可用正常 solve 流程重新核对在线状态后继续。
- `MANUAL_REVIEW`：网站尚未显示接受，而且本地存在不明确提交；不要清空状态盲目重提。

网络错误现在显示请求方法、题目路径、连接/发送或读取响应阶段，以及可识别的底层错误码（如 `ECONNRESET`、`UND_ERR_CONNECT_TIMEOUT`、证书错误）。不会打印原始异常中的 cookie、代理凭据或请求体。提交阶段错误保留 `inflight`，新诊断信息记录在 `lastSubmissionError`。

### 提交后的重定向与受控恢复

客户端使用手动重定向检查：允许 HTTP 301/302/303 将答案 POST 转为同站 HTTPS GET；不会向跨域、HTTP 降级或带 URL 凭据的地址转发 cookie，也不会因 307/308 重放答案 POST。若返回题目页，只有同一登录态页面明确列出的已接受答案与候选值完全相同，才认定提交成功。未确认时仍暂停。

若已用 doctor 核对状态、审查候选答案，并明确决定重新提交一次，可以使用：

```sh
npm run aoc -- solve --year 2025 --day 1 --submit --retry-uncertain
```

这是**显式授权重试**，不是普通 solve 的默认行为。它先读取在线完成状态；如果已通过就不重提，否则重新运行保存的代码和测试，要求结果仍等于待确认答案、未在已知错误答案列表且不处于冷却期，然后归档旧提交记录，发送一次新 POST。不重新调用模型来猜新答案。请求再次失败会保留新的待确认状态并停止；不要循环运行该命令。仅允许指定单日，不能与 `--pending` 批处理一起使用。

**GET 当前正常不代表过去的 POST 没有到达服务器。** 旧版只记录 `fetch failed` 的故障无法事后恢复其底层错误码；需要只读核对状态，必要时在后续请求观察新日志。不要通过关闭 TLS 证书验证来处理证书错误。

环境变量只对当前终端及其新启动的子进程生效。已经运行的 Pi 不会自动获得另一个 PowerShell 窗口中的 cookie；可在该窗口直接运行 doctor，并分享其安全输出，而不是分享 session。

## 恢复与提交保护

- 题目目录从已开放的链接发现，不假定每年有 25 天。获取题面时核对登录态和已通过答案；Part 1 通过后再读取 Part 2。
- input 缓存后不重复下载；网站请求串行，默认最少间隔 3 秒。HTTP 错误停止，不自动重试 POST。
- POST **前**持久化 `inflight`。网络超时、进程崩溃、未知响应时，不知道服务器是否接受了答案；下次运行先查询完成状态。
- 如果在线仍未完成而存在 `inflight`，工具停止。请在浏览器确认结果；仅在确认未通过/未接受且冷却已结束后，备份 `state.json`，把该答案加入对应部分的 `wrong` 数组（如已判错），再移除该部分的 `inflight`。不要直接删整个状态重试。
- 累计尝试次数不会因重启清零；要继续可显式提高 `--attempts`（最多 20）。本地已验证的候选会复用并再次验证。
- `.aoc/run.lock` 阻止并发运行。崩溃留下锁时，先确认旧进程已退出，再手动删除锁。
- Git 仅允许 `solution.js`、`solution.test.js`、`README.md`，不会 `git add .`；禁用 commit hooks，不推送。如果复制后 commit 失败，文件留在工作区供手动检查/提交，不会自动清理或回滚用户文件。
- 已在网站完成、但没有本工具生成产物的题目，会跳过，不会捏造解法或创建空 commit。

## 安全边界与当前限制

- Pi 在独立子进程运行，没有 shell/文件工具，不接收 AoC cookie；模型认证仍由 Pi SDK 正常读取。
- 生成代码进程使用精简环境和 Node `--permission`，仅允许读取本题工作目录，不授予文件写入、子进程或 worker 权限。
- **Node 权限不是可信的 OS 沙箱，也不应视为网络隔离。** 对恶意或不可信生成代码，建议在额外的容器/低权限账号中运行。工具目前不提供容器编排。
- 模型生成的测试不能证明算法正确；网站判题是最终依据。工具不能保证所有题都能解出。
- 当前有累计尝试次数、超时和输出大小限制，**没有美元费用硬上限**；费用仍取决于模型和供应商。
- `.aoc` 含个人数据，不应分享。`.gitignore` 不会自动删除仓库已经跟踪的旧 `input.txt`；本次没有改写既有文件或 Git 历史。
- HTML 解析是对网站页面结构的适配，不是官方稳定 API。结构异常时保守停止；节日期间如网站规则变化，应先复查。

## 离线模型评测

```sh
node automation/benchmark.js
```

不需要 AoC cookie，不提交答案。首轮固定 2023 年六个 Part 1，使用官方公开题面和 GitHub 同一提交的 input/期望答案。参考数据只在主程序判分时使用，不发送给模型。已有结果会断点复用，不会自动重复消费模型调用。

实测报告与评测边界见 [benchmarks/2023-part1-pilot.md](../benchmarks/2023-part1-pilot.md)。这与下面的自动化单元测试是不同的验证。

### 2025 开发集与受限自测

```sh
node automation/dataset-2025.js
node automation/evaluate-2025.js
```

协议与整天划分位于 `benchmarks/2025-protocol.json`。留出集不能通过当前 runner 执行；未审查的 Part 2 会阻塞，不猜补题面。该评测单独对比一次生成和只有 `self_test` 工具的受限 agent，不改变生产解题 worker。

首轮结果、数据缺口和预算边界见 [2025 开发集报告](../benchmarks/2025-development-pilot.md)。初始 `2025-v2` 配对了 23 个 part 的 input/答案，13 个 part 的题面获准使用，实测了 3 个开发集 part。

Day 10 Part 2 已通过完整镜像补齐到新数据版本 `2025-v3`，获准使用的题面增至 14 个；该部分也完成了两种模式的独立补测。旧数据及阻塞记录不改写，参见 [Day 10 Part 2 报告](../benchmarks/2025-day10-part2.md)。

```sh
node automation/complete-day10.js
node automation/evaluate-2025.js --protocol benchmarks/2025-day10-part2-protocol.json
```

runner 更新后会拒绝使用当前代码续接指纹不同的历史实验；旧报告仍保留可查，不应删除历史账本来绕过检查。

## 测试范围

`npm test` 使用模拟 AoC 客户端和临时 Git 仓库，覆盖 HTML 解析、提交错误、两阶段流程、断点恢复、冷却、尝试上限、BigInt、无测试拒绝、文件权限和 Git 文件白名单。测试不调用模型、不提交真实 AoC 答案、不在当前仓库创建 commit。
