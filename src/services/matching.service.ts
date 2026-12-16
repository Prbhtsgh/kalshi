export type RestingOrder = {
    id: number;
    user_id: number;
    price_cents: number;
    remaining_quantity: number;
};

export type Fill = {
    resting: RestingOrder;
    quantity: number,
    restingPrice: number;
    incomingPrice: number;
};

export const computeFills = (incomingUserId: number, incomingPrice: number, incomingQuantity: number, resting: RestingOrder[]) => {
    const fills: Fill[] = [];
    const selfCrossed: RestingOrder[] = [];
    let remaining = incomingQuantity;

    for(const order of resting){
        if(remaining === 0) break;
        if(order.price_cents + incomingPrice < 100) break;

        if(order.user_id === incomingUserId){
            selfCrossed.push(order);
            continue;
        }

        const quantity = Math.min(remaining, order.remaining_quantity);
        fills.push({
            resting: order, quantity,
            restingPrice: order.price_cents,
            incomingPrice: 100 - order.price_cents,
        });
        remaining -= quantity;
    }
    return { fills, remaining, selfCrossed };
};