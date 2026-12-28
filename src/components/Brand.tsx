import Image from 'next/image'
import icon from '../app/icon.svg'

export default function Brand() {
  return <span className="inline-flex items-center gap-2 align-middle text-[22px] font-extrabold tracking-[-.045em] text-white">
    <Image src={icon} alt="" width={34} height={34} unoptimized/>
    Polyaxis
  </span>
}
