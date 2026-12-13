export const parseId = (value: unknown) => {
    const id = Number(value);
    if(!Number.isInteger(id) || id < 1 || id > 2500000000){
        return null;
    }
    return id;
};