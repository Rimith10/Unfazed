const { isDeepStrictEqual } = require('node:util')
function check(ok, message = 'Invalid intake question') {
  if (!ok) throw Object.assign(Error(message), { public:true, status:400 })
}
function clean(s, max) {
  check(typeof s === 'string' && s.trim() && s.length <= max)
  return s.trim()
}
function normalize(items) {
  check(Array.isArray(items) && items.length <= 8)
  const result = items.map(item => {
    if (typeof item === 'string') item = { label:item, type:'short', required:false }
    check(item && ['short','long','radio','dropdown','checkbox'].includes(item.type))
    check(typeof item.required === 'boolean')
    const options = []
    if (['radio','dropdown'].includes(item.type)) {
      check(Array.isArray(item.options) && item.options.length >= 2 && item.options.length <= 8, 'Enter 2–8 choices')
      for (const option of item.options) options.push(clean(option,100))
      check(new Set(options).size === options.length, 'Enter distinct choices')
    }
    return {label:clean(item.label,120),type:item.type,required:item.required,options}
  })
  check(new Set(result.map(x=>x.label)).size === result.length, 'Use different question labels')
  return result
}
function fields(p) {
  return p?.intakeFields?.length ? p.intakeFields : (p?.questions || []).map(label=>({label,type:'short',required:false,options:[]}))
}
function answers(p,d) {
  const specs = fields(p)
  if (p.intakeFields?.length || d.fields !== undefined)
    check(isDeepStrictEqual(d.fields, JSON.parse(JSON.stringify(specs))), 'Questions changed. Refresh before booking.')
  return specs.map(({label,required,type,options},i)=>{
    const raw = d['answer'+i] ?? ''
    check(typeof raw === 'string' && raw.length <= 500)
    const value = raw.trim()
    check(!required || value, 'Complete required intake questions')
    if (value && options.length) check(options.includes(value))
    if (type === 'checkbox') {
      check(!value || value === 'on')
      return {label,value:value ? 'Yes':'No'}
    }
    return {label,value}
  })
}
module.exports = {normalize,fields,answers}
