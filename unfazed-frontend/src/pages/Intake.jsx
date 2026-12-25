import { Choice } from '../Choice'

export function Intake({ fields, prefix = 'answer' }) {
  return fields.map(({label, type, required, options}, i) => {
    const name = prefix + i
    const props = {name, required}
    const title = label + (required ? ' (required)' : ' (optional)')
    if(type === 'radio') return <fieldset key={name}>
      <legend>{title}</legend>
      {options.map((v,j) => <label key={j}><input {...props} type="radio" value={v}/> {v}</label>)}
    </fieldset>
    return <label key={name}>
      {type === 'checkbox' && <input {...props} type="checkbox"/>}
      {title}
      {type === 'dropdown' ? <Choice {...props}>
        <option value="">Select an answer</option>
        {options.map((v,j) => <option key={j}>{v}</option>)}
      </Choice> : type === 'long' ? <textarea {...props} maxLength={500}/> :
        type !== 'checkbox' && <input {...props} maxLength={500}/>}
    </label>
  })
}
