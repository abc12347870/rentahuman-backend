// 1. 引入依赖
const express = require('express');
const cors = require('cors');
const app = express();

// 2. 配置中间件（必备，否则前端请求会出问题）
app.use(cors()); // 开启跨域，允许所有前端域名请求，开发阶段直接用
app.use(express.json()); // 解析前端传的JSON格式参数，必备！

// 3. 内存临时存储（替代数据库，快速上手）
// 存储用户信息：{ 手机号: { password: 密码, token: 登录令牌 } }
const userDB = {};
// 存储验证码：{ 手机号: { code: 验证码, expire: 过期时间戳 } }
const codeDB = {};
// 服务端端口（和前端3000区分开，用3001）
const PORT = 3001;

// 4. 工具函数（复用，抽离出来）
// 生成6位随机数字验证码
function generateCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}
// 生成随机token（登录成功后返回给前端，作为身份凭证）
function generateToken(phone) {
  return phone + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 8);
}
// 验证验证码是否有效（未过期+正确）
function validateCode(phone, code) {
  const codeInfo = codeDB[phone];
  if (!codeInfo) return false; // 未发送验证码
  if (codeInfo.code !== code) return false; // 验证码错误
  if (Date.now() > codeInfo.expire) { // 验证码过期（5分钟有效期）
    delete codeDB[phone]; // 过期删除
    return false;
  }
  return true;
}

// 5. 核心接口：发送验证码 /api/send-code
app.post('/api/send-code', (req, res) => {
  try {
    const { phone } = req.body; // 获取前端传的手机号
    // 校验手机号（和前端正则一致，双重校验）
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      return res.json({ code: 400, msg: '请输入正确的11位手机号' });
    }
    // 生成6位验证码
    const code = generateCode();
    // 存储验证码：5分钟过期（300000毫秒）
    codeDB[phone] = {
      code,
      expire: Date.now() + 300000
    };
    // 模拟发送短信（真实项目中替换为短信平台API，如阿里云/腾讯云短信）
    console.log(`向手机号【${phone}】发送验证码：${code}，5分钟内有效`);
    // 返回给前端成功结果（和前端模拟的格式一致，无缝对接）
    res.json({ code: 200, msg: '验证码发送成功，请注意查收' });
  } catch (error) {
    res.json({ code: 500, msg: '服务器错误，发送验证码失败' });
  }
});

// 6. 核心接口：注册 /api/register
app.post('/api/register', (req, res) => {
  try {
    const { phone, code, password } = req.body; // 获取前端传的参数
    // 1. 校验验证码
    if (!validateCode(phone, code)) {
      return res.json({ code: 400, msg: '验证码错误或已过期' });
    }
    // 2. 校验用户是否已注册
    if (userDB[phone]) {
      return res.json({ code: 400, msg: '该手机号已注册，请直接登录' });
    }
    // 3. 注册成功：存储用户信息（真实项目中密码要加密，这里先简单存储）
    userDB[phone] = { password };
    // 删除已使用的验证码（避免重复注册）
    delete codeDB[phone];
    console.log(`手机号【${phone}】注册成功`);
    // 返回成功结果
    res.json({ code: 200, msg: '注册成功，请登录' });
  } catch (error) {
    res.json({ code: 500, msg: '服务器错误，注册失败' });
  }
});

// 7. 核心接口：登录 /api/login
app.post('/api/login', (req, res) => {
  try {
    const { phone, code, password } = req.body;
    // 支持两种登录方式：验证码登录（前端传code）/密码登录（前端传password）
    if (code) {
      // 验证码登录
      if (!validateCode(phone, code)) {
        return res.json({ code: 400, msg: '验证码错误或已过期' });
      }
      // 未注册用户，验证码正确则自动注册（可选优化，提升体验）
      if (!userDB[phone]) {
        userDB[phone] = { password: '' }; // 密码留空，后续可完善
      }
    } else if (password) {
      // 密码登录
      if (!userDB[phone] || userDB[phone].password !== password) {
        return res.json({ code: 400, msg: '手机号或密码错误' });
      }
    } else {
      return res.json({ code: 400, msg: '请输入验证码或密码' });
    }
    // 登录成功：生成token，更新用户信息
    const token = generateToken(phone);
    userDB[phone].token = token;
    // 删除已使用的验证码
    delete codeDB[phone];
    console.log(`手机号【${phone}】登录成功，token：${token}`);
    // 返回给前端：成功状态+token（前端存localStorage）
    res.json({
      code: 200,
      msg: '登录成功',
      data: { token }
    });
  } catch (error) {
    res.json({ code: 500, msg: '服务器错误，登录失败' });
  }
});

// 8. 启动后端服务
app.listen(PORT, () => {
  console.log(`后端服务启动成功！运行在：http://localhost:${PORT}`);
  console.log('接口列表：');
  console.log('1. 发送验证码：POST http://localhost:3001/api/send-code');
  console.log('2. 注册：POST http://localhost:3001/api/register');
  console.log('3. 登录：POST http://localhost:3001/api/login');
});