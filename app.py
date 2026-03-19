import csv, os, random
from datetime import datetime
from flask import Flask, jsonify, request, render_template

app = Flask(__name__)
CSV_PATH = os.path.join(os.path.dirname(__file__), "results.csv")
CSV_COLS = ["Date", "Time", "Duration", "WPM", "Accuracy", "TotalChars", "CorrectChars", "IncorrectChars"]

WORDS = [
    "the","be","to","of","and","a","in","that","have","it","for","not","on","with","he","as","you","do","at","this",
    "but","his","by","from","they","we","say","her","she","or","an","will","my","one","all","would","there","their",
    "what","so","up","out","if","about","who","get","which","go","me","when","make","can","like","time","no","just",
    "him","know","take","people","into","year","your","good","some","could","them","see","other","than","then","now",
    "look","only","come","its","over","think","also","back","after","use","two","how","our","work","first","well",
    "way","even","new","want","because","any","these","give","day","most","us","great","between","need","large",
    "often","hand","high","place","hold","free","real","life","few","north","open","seem","together","next","white",
    "children","begin","got","walk","example","ease","paper","group","always","music","those","both","mark","book",
    "letter","until","mile","river","car","feet","care","second","enough","plain","girl","usual","young","ready",
    "above","ever","red","list","though","feel","talk","bird","soon","body","dog","family","direct","pose","leave",
    "song","measure","door","product","black","short","numeral","class","wind","question","happen","complete","ship",
    "area","half","rock","order","fire","south","problem","piece","told","knew","pass","since","top","whole","king",
    "space","heard","best","hour","better","true","during","hundred","five","remember","step","early","hold","west",
    "ground","interest","reach","fast","verb","sing","listen","six","table","travel","less","morning","ten","simple",
    "several","vowel","toward","war","lay","against","pattern","slow","center","love","person","money","serve","appear",
    "road","map","science","rule","govern","pull","cold","notice","voice","unit","power","town","fine","certain","fly",
    "lead","cry","dark","machine","note","wait","plan","figure","star","box","noun","field","rest","correct","able",
    "pound","done","beauty","drive","stood","contain","front","teach","week","final","gave","green","oh","quick","develop",
    "ocean","warm","free","minute","strong","special","mind","behind","clear","tail","produce","fact","street","inch",
    "lot","nothing","course","stay","wheel","full","force","blue","object","decide","surface","deep","moon","island",
    "foot","yet","busy","test","record","boat","common","gold","possible","plane","stead","dry","wonder","laugh",
    "thousand","ago","ran","check","game","shape","yes","miss","brought","heat","snow","bed","bring","sit","perhaps",
    "fill","east","weight","language","among","spell","air","sun","bright","design","together","cool","rain","never",
    "winter","sat","written","wild","instrument","kept","glass","choose","desert","suit","current","lift","rose",
    "arrive","master","track","parent","shore","division","sheet","substance","favor","connect","input","string",
    "end","does","another","flat","field","cross","happy","exact","require","broad","prepare","monster","clock",
    "tiny","page","amount","company","cover","nice","apple","sleep","valley","afraid","train","round","shape"
]

def ensure_csv():
    if not os.path.exists(CSV_PATH):
        with open(CSV_PATH, "w", newline="") as f:
            csv.DictWriter(f, fieldnames=CSV_COLS).writeheader()

def save_result(data):
    ensure_csv()
    now = datetime.now()
    row = {
        "Date": now.strftime("%Y-%m-%d"),
        "Time": now.strftime("%H:%M:%S"),
        "Duration": data["duration"],
        "WPM": data["wpm"],
        "Accuracy": data["accuracy"],
        "TotalChars": data["totalChars"],
        "CorrectChars": data["correctChars"],
        "IncorrectChars": data["incorrectChars"],
    }
    with open(CSV_PATH, "a", newline="") as f:
        csv.DictWriter(f, fieldnames=CSV_COLS).writerow(row)

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/words")
def get_words():
    count = request.args.get("count", 60, type=int)
    words = random.sample(WORDS, min(count, len(WORDS)))
    return jsonify([w + " " for w in words])

@app.route("/api/result", methods=["POST"])
def post_result():
    save_result(request.get_json())
    return jsonify({"status": "ok"})

if __name__ == "__main__":
    ensure_csv()
    app.run(host="127.0.0.1", port=5000, debug=False)