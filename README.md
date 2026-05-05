# ChatGPT 提问定位刻度条

一个用于 ChatGPT 网页版的用户脚本，会在页面右侧生成提问定位条，方便在长对话中快速跳转到某一次提问。

## 效果预览

![效果预览](./11.png)

## 功能概述

- 自动识别 ChatGPT 对话中的用户提问
- 在页面右侧生成定位圆点
- 点击圆点即可跳转到对应提问
- 鼠标悬停可查看提问预览
- 当前所在提问会自动高亮

## 安装步骤

### 1. 安装脚本管理器

先在浏览器中安装一个用户脚本管理器，推荐使用 Tampermonkey：

- Chrome / Edge / Brave / Arc：安装 [Tampermonkey](https://www.tampermonkey.net/)
- Firefox：也可以使用 Tampermonkey 或 Violentmonkey

安装完成后，浏览器右上角通常会出现 Tampermonkey 图标。

### 2. 创建新脚本

点击浏览器右上角的 Tampermonkey 图标，选择：

```text
添加新脚本
```

或英文界面中的：

```text
Create a new script
```

进入编辑页面后，删除默认生成的示例代码。

### 3. 粘贴脚本代码

将本项目中的完整脚本代码复制进去（code.js ）。

脚本开头应包含类似下面的 UserScript 信息：

```javascript
// ==UserScript==
// @name         ChatGPT 提问定位刻度条 优化版
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @grant        none
// ==/UserScript==
```

### 4. 保存脚本

按下快捷键保存：

```text
Ctrl + S
```

或点击编辑器菜单中的「文件 / 保存」。

保存后，确保脚本处于启用状态。

### 5. 打开 ChatGPT

访问：

```text
https://chatgpt.com/
```

打开任意一段已有对话，或开始一段新对话。

如果页面中存在用户提问，右侧会自动出现提问定位条。

## 使用方法

- 点击右侧圆点：跳转到对应提问
- 鼠标悬停圆点：查看提问内容预览
- 滚动页面：当前提问圆点会自动高亮

## 兼容范围

脚本匹配以下地址：

```javascript
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
```

## 注意事项

ChatGPT 网页结构可能会变化。如果未来页面更新导致脚本失效，需要调整用于识别用户提问的选择器。

当前脚本主要依赖：

```javascript
[data-message-author-role="user"]
```

## License

MIT
