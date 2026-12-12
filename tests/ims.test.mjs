import {imsReview} from '../src/ims.mjs';
function tests(imsReview){
 const recipient="32AAAAA0000A1Z1",base={recipient,supplier:"32BBBBB0000B1Z2",type:"INV",invoice:"001",date:"2026-11-01"};
 const row={...base,action:"Accepted"};let n=0;const ok=v=>{if(!v)throw Error("IMS test "+(n+1));n++};
 ok(imsReview([row],[base],[base],recipient)[0].matchStatus==="linked_books_and_2b");
 ok(imsReview([{...row,action:"Pending"}],[base],[],recipient)[0].matchStatus==="action_review");
 ok(imsReview([{...row,action:"Rejected"}],[base],[base],recipient)[0].matchStatus==="action_conflicts_with_2b_review");
 ok(imsReview([{...row,action:"No Action"}],[base],[],recipient)[0].action==="NO_ACTION");
 ok(imsReview([row,row],[base],[base],recipient)[0].matchStatus==="ambiguous_ims");
 ok(imsReview([{...row,invoice:1}],[base],[base],recipient)[0].matchStatus==="invalid_ims");
 ok(imsReview([{...row,recipient:"32CCCCC0000C1Z3"}],[base],[base],recipient)[0].matchStatus==="invalid_ims");
 ok(imsReview([{...row,date:"01-11-2026"}],[base],[base],recipient)[0].matchStatus==="linked_books_and_2b");
 return n;
}
console.log(`${tests(imsReview)} IMS assertions passed`);
