const {randomInt,createHmac} = require('node:crypto')
const bcrypt = require('bcryptjs')
const User = require('../models/therapist')
const mail = require('../services/emailService')
const {logoutTherapist} = require('./authController')
const error = (res,message) => res.status(400).json({message})
const digest = (user,email,code) => createHmac('sha256',process.env.JWT_SECRET)
  .update(JSON.stringify(['change-email',user.id,user.email,user.sessionVersion||0,email,code])).digest('hex')
function identity(user) {
  return {_id:user._id,email:user.email,isActive:true,isEmailVerified:true,
    ...(user.sessionVersion ? {sessionVersion:user.sessionVersion} : {$or:[{sessionVersion:0},{sessionVersion:{$exists:false}}]})}
}
async function authorized(req,res) {
  const user = await User.findOne(identity(req.therapist)).select('+password_hash')
  const {password} = req.body
  if (user && typeof password==='string' && await bcrypt.compare(password,user.password_hash)) return user
  res.status(403).json({message:'Check your current password.'})
}
async function finish(req,res,user) {
  req.app.locals.disconnectUser?.(user.id)
  return logoutTherapist(req,res)
}
exports.update = async (req,res)=>{
  const u = await authorized(req,res)
  if (!u) return
  const {name,phone,newPassword} = req.body
  let changes
  if (newPassword !== undefined) {
    if (typeof newPassword!=='string' || newPassword.trim().length<12 || Buffer.byteLength(newPassword)>72)
      return error(res,'Use at least 12 characters and at most 72 bytes.')
    changes = {$set:{password_hash:await bcrypt.hash(newPassword,12)},$inc:{sessionVersion:1},$unset:{recovery:1,emailChange:1}}
  } else {
    if (typeof name!=='string'||name.trim().length<2||name.length>100) return error(res,'Enter your full name.')
    if (typeof phone!=='string'||(phone && !/^\+?[0-9]{7,15}$/.test(phone))) return error(res,'Enter 7–15 digits with an optional + prefix.')
    changes = {$set:{name:name.trim(),phone}}
  }
  const result=await User.updateOne(identity(u),changes)
  if (!result.matchedCount) return error(res,'Sign in again to save changes.')
  if (newPassword) return finish(req,res,u)
  res.json({saved:true})
}
exports.send = async(req,res)=>{
  const u=await authorized(req,res)
  if (!u) return
  const email=req.body.email.trim().toLowerCase()
  if (await User.exists({email})) return error(res,'Choose a different email.')
  const code=String(randomInt(1000000)).padStart(6,'0')
  const now=Date.now()
  const result=await User.updateOne({$and:[identity(u),{$or:[{'emailChange.sent':{$exists:false}},{'emailChange.sent':{$lte:now-60000}}]}]},
    {$set:{emailChange:{digest:digest(u,email,code),sent:now,expires:now+600000,attempts:0}}})
  if (!result.modifiedCount) return error(res,'Wait one minute before requesting another code.')
  await mail({to:email,subject:'Verify your new Unfazed email',text:'Your email change code is '+code+'. It expires in 10 minutes.'})
  res.json({sent:true})
}
exports.verify = async(req,res)=>{
  const u=req.therapist
  const email=req.body.email.trim().toLowerCase()
  const code=req.body.otp
  if(typeof code!=='string'||!/^\d{6}$/.test(code)) return error(res,'Enter six digits.')
  const match=digest(u,email,code)
  const filter={...identity(u),'emailChange.expires':{$gt:Date.now()},'emailChange.attempts':{$lt:5}}
  try {
    const result=await User.updateOne({...filter,'emailChange.digest':match},
      {$set:{email},$inc:{sessionVersion:1},$unset:{emailChange:1,recovery:1}})
    if(result.modifiedCount) return finish(req,res,u)
  } catch(e) {
    if(e.code===11000) return error(res,'Choose a different email.')
    throw e
  }
  await User.updateOne({...filter,'emailChange.digest':{$ne:match}},{$inc:{'emailChange.attempts':1}})
  return error(res,'Invalid or expired code.')
}
