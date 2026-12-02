import Label from './Label';

interface InfoFieldProps {
    label: string,
    value: string | number,
    withLabel?: boolean;
}

const InfoField = ({ label, value, withLabel = true }: InfoFieldProps) => {
    return (
        <div className='w-full'>
            {withLabel && (
                <Label label={label} />
            )}
            <p className='text-grey'>
                {value}
            </p>
        </div>
    )
}

export default InfoField
