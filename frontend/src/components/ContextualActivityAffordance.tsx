export function ContextualActivityAffordance({ identity, onCompare }: {
  identity: string
  onCompare: () => void
}) {
  return <div className="contextual-activity-affordance">
    <strong>{identity}</strong>
    <button type="button" onClick={onCompare}>Compare</button>
  </div>
}
