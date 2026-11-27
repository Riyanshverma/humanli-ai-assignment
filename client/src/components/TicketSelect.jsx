import { useId } from 'react'
import { Select } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'

export default function TicketSelect({ label, hideLabel = false, value, onValueChange, options }) {
  const labelId = useId()

  return (
    <div className="select-field">
      {!hideLabel && <span id={labelId} className="select-label">{label}</span>}
      <Select.Root items={options} value={value} onValueChange={onValueChange}>
        <Select.Trigger
          className="select-trigger"
          aria-label={hideLabel ? label : undefined}
          aria-labelledby={hideLabel ? undefined : labelId}
        >
          <Select.Value className="select-value" />
          <Select.Icon className="select-chevron" render={<ChevronDown aria-hidden="true" />} />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner className="select-positioner" align="start" alignItemWithTrigger={false} sideOffset={5}>
            <Select.Popup className="select-popup">
              <Select.List className="select-list">
                {options.map((option) => (
                  <Select.Item key={option.value} value={option.value} className="select-option">
                    <Select.ItemText>{option.label}</Select.ItemText>
                    <Select.ItemIndicator className="select-indicator">
                      <Check aria-hidden="true" />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  )
}
