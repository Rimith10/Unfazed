const mongoose=require('mongoose')
const User=require('./models/therapist')
const protect=require('./middleware/authMiddleware')
const router=require('express').Router()
function check(ok,message='Invalid details',status=400){if(!ok)throw Object.assign(new Error(message),{public:true,status})}
function text(s,max=100){check(typeof s==='string'&&s.trim()&&s.length<=max);return s.trim()}
function fields(s,max){return [...new Set(text(s,500).split(',').map(v=>text(v,max)))]}
const Practice=mongoose.model('Practice',new mongoose.Schema({_id:mongoose.Schema.Types.ObjectId},{optimisticConcurrency:true}))
const published={isActive:true,isEmailVerified:true,isProfileComplete:true,role:'therapist'}
const visible='name qualification bio specializations languages fee services slug -_id'
router.get('/profiles',async(req,res)=>{
 const {slug,language,fee,when}=req.query
 const filter={...published}
 if(slug)filter.slug=text(slug)
 if(language)filter.languages=text(language,50)
 const bounds=[null,{$lt:500},{$gte:500,$lt:1000},{$gte:1000,$lte:2000},{$gt:2000}]
 if(fee){check(/^[1-4]$/.test(fee));filter.fee=bounds[fee]}
 const people=await User.find(filter).collation({locale:'en',strength:2}).sort({name:1})
 const result=[]
 for(const u of people){
 const profile=await User.findOne({_id:u.id,...published}).select(visible).lean()
 if(profile)result.push(profile)
 }
 res.json(result)
})
router.use(protect)
router.use((req,res,next)=>{req.user=req.therapist;next()})
router.post('/profile',async({user,body:d},res)=>{
 check(user.role==='therapist','Therapists only',403)
 check(Number.isSafeInteger(+d.fee)&&+d.fee>0&&+d.fee<=100000,'Enter a valid whole rupee fee')
 Object.assign(user,{bio:text(d.bio,1500),qualification:text(d.qualification,200),languages:fields(d.languages,50),specializations:fields(d.specializations),services:fields(d.services),fee:+d.fee,isProfileComplete:true})
 await user.save();res.json({slug:user.slug})
})
module.exports={router,Practice,User,check,text}
