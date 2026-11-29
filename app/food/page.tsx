import FoodApp from '@/components/FoodApp';
import Gate from '@/components/Gate';
export const metadata = { title: '음식 레시피 · 자취방 허브' };
export default function Page() { return <Gate><FoodApp /></Gate>; }
