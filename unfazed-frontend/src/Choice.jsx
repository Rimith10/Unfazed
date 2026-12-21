import './choice.css'

export function Choice({ className = '', ...props }) {
  return <select {...props} className={'serenity-choice ' + className} />
}
