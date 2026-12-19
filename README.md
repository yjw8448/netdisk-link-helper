# 网盘链接与解压密码助手

一个运行在 ScriptCat / Tampermonkey / Violentmonkey 上的通用用户脚本：在任意网页提取网盘链接、自动配对提取码、按资源站点记录解压密码，并跳过外链中转页。

## 功能

- **网盘链接提取**：正文、链接、`data-*` / `onclick` / `input` 属性、二维码（本地解码，含反色）中的网盘链接；支持 20+ 家网盘。
- **混淆域名还原**：`盘.度.com`、`pan 点 baidu 点 com` 等写法。
- **提取码配对**：就近取码，打开链接自动拼 `?pwd=码#码`；分享页自动填写并提交；记忆回填。
- **解压密码**：识别「解压密码 / 压缩密码 / unzip password」（含中文密码），按资源站点保存，悬浮条一键复制 / 填入，管理弹窗可查看与删除。
- **划词识别 / F1 识别框 / 剪贴板识别**。
- **链接直跳**：跳过中转页，URL 多层剥壳（query / hash / base64 / hex），点击直达、`window.open` 接管、落地中转页自动跳；网盘链接不走直跳，避免重复开标签。
- **网盘增强**：百度网盘会员界面增强、夸克分享页首次登录弹窗自动关闭（用户主动操作后不再干预）。
- **设置**：所有开关集中在 ScriptCat 菜单 → ⚙️ 设置；「关于」页列出功能与来源。

## 安装

1. 安装 [ScriptCat](https://docs.scriptcat.org/)（或 Tampermonkey / Violentmonkey）。
2. 打开脚本安装地址：
   <https://raw.githubusercontent.com/yjw8448/netdisk-link-helper/main/netdisk-link-helper.user.js>
3. 在脚本管理器中确认安装；右下角出现悬浮面板即生效。

也可把仓库里的 `netdisk-link-helper.user.js` 直接拖进脚本管理器。

## 隐私

- 脚本**不发任何网络请求**，不上传页面内容、密码或统计。
- 提取码记忆、解压密码、开关设置只存在脚本管理器自己的本地存储中。
- 菜单可清零统计、清空解压密码记录；设置中可关闭解压密码自动记录与自动填入。
- 运行时只在浏览器控制台打印本地调试日志（含当前 URL），不会外发。

## 参考项目与致谢

本脚本由多个开源 / 公开脚本整合、改写而来，保留原作者署名与许可证；如原项目要求，请优先遵守其许可证。

| 项目 | 作者 / 来源 | 许可证 | 本脚本中的用途 |
| --- | --- | --- | --- |
| [链接直跳助手 jump-hub v1.3.11](https://scriptcat.org/script-show-page/8093) | EFate | MIT | 直跳引擎、站点规则、URL 剥壳、`window.open` 接管与落地自跳 |
| [jsQR v1.4.0](https://github.com/cozmo/jsQR) | cozmo | Apache-2.0 | 内嵌离线二维码解码（canvas / img，含反色） |
| [网盘智能识别助手](https://www.youxiaohou.com/tool/install-panai.html) | syhyz1990（原作者），油小猴整理 | 见原站 | 划词识别、F1 识别框、设置项设计参考 |
| [网盘自动填写访问码【威力加强版】](https://greasyfork.org/zh-CN/scripts/29762) | Greasy Fork 脚本作者 | 见原站 | 点击链接自动带码、分享页自动填码思路 |
| [(改)百度网盘会员青春版](https://github.com/hmjz100/BaiduNetDiskYouthMember) | hmjz100；原作者 [Gwen0x4c3](https://greasyfork.org/scripts/469774) | AGPL-3.0-or-later | 百度网盘会员界面增强 hooks |
| gamers520 - 二维码转链接 | 原始用户脚本 | 见原站 | 二维码链接框与网盘链接提取的最初形态 |

## 许可证

本仓库整合了 AGPL-3.0-or-later 许可的代码，因此整体以 **AGPL-3.0-or-later** 发布，详见 [LICENSE](./LICENSE)。第三方组件保留各自许可证，见上表与代码内注释。
