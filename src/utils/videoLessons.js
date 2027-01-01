export const videoLessons = [
  {
    id:"queen", title:"Trap the king on the back rank",
    fen:"6k1/8/8/8/8/5K2/8/3Q4 w - - 0 1",
    steps:[
      ["","Find a move that keeps the black king on rank eight."],
      ["Qd7","The queen now guards every square on rank seven.",7],
      ["Kh8","Black can only move along the back rank. Here the king takes the corner.",7],
      ["Kf4","Bring your king closer. Black still has g8, so this is not stalemate.",7]
    ]
  },
  {
    id:"rook", title:"Push the king back with a rook",
    fen:"8/8/5k2/8/4K3/8/8/R7 w - - 0 1",
    steps:[
      ["","Can the rook stop Black from reaching rank five?"],
      ["Ra5","The rook covers rank five from a safe distance.",5],
      ["Ke6","The kings now face each other. White guards d5, e5 and f5.",5],
      ["Ra6+","Check from the side. Black must step back to rank seven.",6]
    ]
  },
  {
    id:"pawn", title:"Turn a pawn into a queen",
    fen:"8/2P2k2/1K6/8/8/8/8/8 w - - 0 1",
    steps:[
      ["","The pawn is one step from promotion. Can Black reach c8?"],
      ["c8=Q","Black is too far away. Move to c8 and choose a queen."],
      ["Kf6","Black still has legal moves after promotion. The game continues."],
      ["Qc5","Cut off rank five. Bring your king closer before trying to give mate.",5]
    ]
  }
];
